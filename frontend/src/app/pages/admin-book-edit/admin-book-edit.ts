import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, Injector, afterNextRender, computed, effect, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { Book, Language } from '../../core/models/book';
import { LANGUAGE_LABELS } from '../../core/models/labels';
import { LoadState } from '../../core/models/load-state';
import { AdminService } from '../../core/services/admin.service';
import { CatalogService } from '../../core/services/catalog.service';
import { isbnValidator, normalizeIsbn } from '../../core/validators/isbn';

type BookField = 'title' | 'author' | 'isbn' | 'id_genre' | 'language' | 'synopsis';

/**
 * Edita la fitxa (Figma «Administració · Edita la fitxa»). Ruta /admin/llibres/:id/editar.
 *
 * Corregeix les dades compartides del llibre (no les de cada exemplar) i el destacat a l'inici.
 * Les regles són les mateixes que en publicar un llibre nou; l'ISBN no pot ser el d'una altra fitxa (422).
 * El slug no canvia: els enllaços a la fitxa pública continuen funcionant.
 */
@Component({
  selector: 'app-admin-book-edit',
  imports: [RouterLink, ReactiveFormsModule],
  templateUrl: './admin-book-edit.html',
})
export class AdminBookEdit {
  private readonly admin = inject(AdminService);
  private readonly injector = inject(Injector);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly title = inject(Title);

  /** :id de la ruta (withComponentInputBinding). */
  readonly id = input.required<string>();

  protected readonly genres = toSignal(inject(CatalogService).genres().pipe(catchError(() => of([]))), {
    initialValue: [],
  });
  protected readonly languageOptions = Object.entries(LANGUAGE_LABELS) as [Language, string][];

  private readonly state = toSignal(
    toObservable(this.id).pipe(
      switchMap((id) =>
        this.admin.book(Number(id)).pipe(
          map((book): LoadState<Book> => ({ status: 'ok', data: book })),
          catchError((e: HttpErrorResponse) => of<LoadState<Book>>({ status: 'error', notFound: e.status === 404 })),
          startWith<LoadState<Book>>({ status: 'loading' }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as LoadState<Book> },
  );

  protected readonly loading = computed(() => this.state().status === 'loading');
  protected readonly notFound = computed(() => {
    const state = this.state();
    return state.status === 'error' && !!state.notFound;
  });
  protected readonly failed = computed(() => this.state().status === 'error' && !this.notFound());

  /** La fitxa tal com és ara (després de desar, la versió nova). */
  protected readonly book = signal<Book | null>(null);

  protected readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(255)] }),
    author: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(255)] }),
    isbn: new FormControl('', { nonNullable: true, validators: isbnValidator }),
    id_genre: new FormControl<number | null>(null, Validators.required),
    language: new FormControl<Language | null>(null, Validators.required),
    synopsis: new FormControl('', { nonNullable: true, validators: Validators.maxLength(2000) }),
    is_featured: new FormControl(false, { nonNullable: true }),
  });

  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal<string | null>(null);
  private readonly serverErrors = signal<Record<string, string[]>>({});

  constructor() {
    // En carregar la fitxa: s'omple el formulari i el títol de la pestanya del navegador
    effect(() => {
      const state = this.state();
      if (state.status === 'ok') {
        this.fill(state.data);
        this.title.setTitle(`Edita «${state.data.title}» · Administració · Unshelf`);
      }
    });
  }

  protected showError(field: BookField): boolean {
    const control = this.form.controls[field];
    return (control.invalid && control.touched) || !!this.serverErrors()[field];
  }

  protected serverError(field: BookField): string | null {
    return this.serverErrors()[field]?.[0] ?? null;
  }

  protected save(): void {
    const book = this.book();
    if (!book || this.saving()) {
      return;
    }
    this.saved.set(false);
    this.error.set(null);
    this.serverErrors.set({});
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.focusAfterRender('[aria-invalid="true"]');
      return;
    }

    const value = this.form.getRawValue();
    this.saving.set(true);
    this.admin
      .updateBook(book.id_book, {
        title: value.title.trim(),
        author: value.author.trim(),
        isbn: normalizeIsbn(value.isbn) || null,
        id_genre: value.id_genre!,
        language: value.language!,
        synopsis: value.synopsis.trim() || null,
        is_featured: value.is_featured,
      })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.fill(updated);
          this.saved.set(true);
        },
        error: (e: HttpErrorResponse) => {
          this.saving.set(false);
          if (e.status === 422 && e.error?.errors) {
            this.serverErrors.set(e.error.errors);
            this.focusAfterRender('[aria-invalid="true"]');
          } else {
            this.error.set(e.error?.message ?? "No s'han pogut desar els canvis. Torna-ho a provar.");
          }
        },
      });
  }

  private fill(book: Book): void {
    this.book.set(book);
    this.form.reset({
      title: book.title,
      author: book.author,
      isbn: book.isbn ?? '',
      id_genre: book.genre?.id_genre ?? null,
      language: book.language,
      synopsis: book.synopsis ?? '',
      is_featured: book.is_featured,
    });
  }

  private focusAfterRender(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }
}
