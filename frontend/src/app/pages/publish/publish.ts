import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { BookCover } from '../../core/components/book-cover/book-cover';
import { CopyFields, copyDataFrom, createCopyForm } from '../../core/components/copy-fields/copy-fields';
import { PhotoField } from '../../core/components/photo-field/photo-field';
import { Book, Language } from '../../core/models/book';
import { LANGUAGE_LABELS } from '../../core/models/labels';
import { AuthService } from '../../core/services/auth.service';
import { CatalogService } from '../../core/services/catalog.service';
import { CopyService, NewBookData, PublishData } from '../../core/services/copy.service';

/** D'on surten les dades del llibre: encara cap, trobat per ISBN o escrites a mà. */
type BookSource = 'none' | 'found' | 'manual';
type LookupStatus = 'idle' | 'searching' | 'not-found' | 'error';
type BookField = 'title' | 'author' | 'language' | 'id_genre' | 'synopsis';

/** ISBN-10 o ISBN-13, sense guions ni espais (com el normalitza l'API). */
function normalizeIsbn(value: string): string {
  return value.replace(/[^0-9Xx]/g, '').toUpperCase();
}

function isbnValidator(control: AbstractControl<string>): ValidationErrors | null {
  const isbn = normalizeIsbn(control.value ?? '');
  return isbn === '' || /^(\d{9}[\dX]|\d{13})$/.test(isbn) ? null : { isbn: true };
}

/**
 * Publica un llibre (Figma «Llibres · Publica un llibre · Cerca ISBN»).
 *
 * 1. Cerca per ISBN (GET /books/lookup). Si el llibre ja és al catàleg, se'n reaprofita la fitxa;
 *    si no, o si l'usuari no té l'ISBN, omple les dades del llibre i n'afegeix una foto.
 * 2. Dades de l'exemplar (component compartit amb l'edició).
 * 3. On es recull: la ciutat del perfil (no es demana per a cada exemplar).
 *
 * En publicar: POST /copies i, si hi ha foto, POST /copies/{id}/photo. Després es va a la fitxa del llibre.
 */
@Component({
  selector: 'app-publish',
  imports: [ReactiveFormsModule, RouterLink, BookCover, CopyFields, PhotoField],
  templateUrl: './publish.html',
  styleUrl: './publish.scss',
})
export class Publish {
  private readonly copies = inject(CopyService);
  private readonly catalog = inject(CatalogService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly isbnInput = viewChild.required<ElementRef<HTMLInputElement>>('isbnInput');

  protected readonly genres = toSignal(this.catalog.genres(), { initialValue: [] });
  protected readonly languageOptions = Object.entries(LANGUAGE_LABELS) as [Language, string][];
  protected readonly city = computed(() => this.auth.user()?.city ?? '');

  // 1. Llibre
  protected readonly isbn = new FormControl('', { nonNullable: true, validators: isbnValidator });
  protected readonly lookup = signal<LookupStatus>('idle');
  protected readonly source = signal<BookSource>('none');
  protected readonly foundBook = signal<Book | null>(null);

  protected readonly bookForm = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(255)] }),
    author: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(255)] }),
    language: new FormControl<Language | null>(null, Validators.required),
    id_genre: new FormControl<number | null>(null, Validators.required),
    synopsis: new FormControl('', { nonNullable: true, validators: Validators.maxLength(2000) }),
  });
  protected readonly photo = signal<File | null>(null);

  // 2. Exemplar
  protected readonly copyForm = createCopyForm();

  // Enviament
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly serverErrors = signal<Record<string, string[]>>({});

  /** Error de la secció del llibre quan s'intenta publicar sense haver-lo triat. */
  protected readonly bookMissing = computed(() => this.submitted() && this.source() === 'none');

  /** Cerca el llibre per ISBN. Si no hi és, es passa a omplir les dades a mà (amb l'ISBN ja posat). */
  protected search(): void {
    this.isbn.markAsTouched();
    const isbn = normalizeIsbn(this.isbn.value);
    if (isbn === '') {
      this.isbn.setErrors({ required: true });
      return;
    }
    if (this.isbn.invalid) {
      return;
    }

    this.lookup.set('searching');
    this.copies.lookupIsbn(isbn).subscribe({
      next: (books) => {
        const book = books[0] ?? null;
        this.foundBook.set(book);
        this.lookup.set(book ? 'idle' : 'not-found');
        this.source.set(book ? 'found' : 'manual');
      },
      error: () => this.lookup.set('error'),
    });
  }

  /** «No tinc l'ISBN»: omplir les dades del llibre a mà. */
  protected fillManually(): void {
    this.foundBook.set(null);
    this.lookup.set('idle');
    this.source.set('manual');
    this.focusAfterRender('#title');
  }

  /** «No és aquest llibre»: tornar a començar la cerca. */
  protected changeBook(): void {
    this.foundBook.set(null);
    this.lookup.set('idle');
    this.source.set('none');
    this.isbn.reset();
    afterNextRender(() => this.isbnInput().nativeElement.focus(), { injector: this.injector });
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.submitted.set(true);
    this.error.set(null);
    this.serverErrors.set({});
    this.copyForm.markAllAsTouched();

    const manual = this.source() === 'manual';
    if (manual) {
      this.bookForm.markAllAsTouched();
    }

    const bookValid = this.source() === 'found' || (manual && this.bookForm.valid && !!this.photo());
    if (!bookValid || this.copyForm.invalid) {
      this.focusAfterRender('[aria-invalid="true"]');
      return;
    }

    const found = this.foundBook();
    const payload: PublishData = found
      ? { ...copyDataFrom(this.copyForm), id_book: found.id_book }
      : { ...copyDataFrom(this.copyForm), book: this.newBookData() };
    const photo = manual ? this.photo() : null;

    this.saving.set(true);
    this.copies
      .create(payload)
      .pipe(
        // La foto va després, amb l'exemplar ja creat. Si falla, l'exemplar queda publicat
        // igualment i la fitxa ho avisa (es pot afegir des de l'edició).
        switchMap((copy) =>
          photo
            ? this.copies.uploadPhoto(copy.id_copy, photo).pipe(
                map(() => ({ copy, photoFailed: false })),
                catchError(() => of({ copy, photoFailed: true })),
              )
            : of({ copy, photoFailed: false }),
        ),
      )
      .subscribe({
        next: ({ copy, photoFailed }) =>
          this.router.navigate(['/llibres', copy.book!.slug], { state: { published: true, photoFailed } }),
        error: (e: HttpErrorResponse) => {
          this.saving.set(false);
          if (e.status === 422 && e.error?.errors) {
            this.serverErrors.set(e.error.errors);
            this.error.set('Revisa els camps marcats.');
            this.focusAfterRender('[aria-invalid="true"]');
          } else {
            this.error.set("No s'ha pogut publicar el llibre. Torna-ho a provar més tard.");
          }
        },
      });
  }

  protected showIsbnError(): boolean {
    return this.isbn.invalid && this.isbn.touched;
  }

  protected showBookError(field: BookField): boolean {
    const control = this.bookForm.controls[field];
    return (control.invalid && control.touched) || !!this.serverErrors()[`book.${field}`];
  }

  protected bookServerError(field: BookField): string | null {
    return this.serverErrors()[`book.${field}`]?.[0] ?? null;
  }

  private newBookData(): NewBookData {
    const value = this.bookForm.getRawValue();
    const isbn = normalizeIsbn(this.isbn.value);
    return {
      title: value.title.trim(),
      author: value.author.trim(),
      isbn: isbn || null,
      language: value.language!,
      id_genre: value.id_genre!,
      synopsis: value.synopsis.trim() || null,
    };
  }

  /** Porta el focus al primer element que coincideix, quan ja s'ha pintat (p. ex. el primer camp amb error). */
  private focusAfterRender(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }
}
