import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, Injector, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable, catchError, map, of, startWith, switchMap } from 'rxjs';
import { Book } from '../../core/models/book';
import { firstName } from '../../core/models/book-request';
import { LoadState } from '../../core/models/load-state';
import { AuthService } from '../../core/services/auth.service';
import { CatalogService } from '../../core/services/catalog.service';
import { RequestService } from '../../core/services/request.service';
import { CopyCard } from '../book-detail/copy-card/copy-card';
import { queryParam } from '../../core/utils/query-param';

/** Durades que accepta l'API; el propietari en fixa el màxim. */
const LOAN_WEEKS = [2, 4, 8];

/**
 * Sol·licita un exemplar (Figma «Sol·licituds · Sol·licita un exemplar»).
 * Ruta /sollicituds/nova?llibre=<slug>&exemplar=<id>.
 *
 * L'exemplar es llegeix de la fitxa pública del llibre (GET /books/{slug}), que ja inclou
 * el propietari i, amb sessió, si l'usuari ja l'ha sol·licitat (my_request).
 * En enviar (POST /requests) es va a la pàgina de la sol·licitud, que fa de confirmació.
 */
@Component({
  selector: 'app-request-new',
  imports: [ReactiveFormsModule, RouterLink, CopyCard],
  templateUrl: './request-new.html',
})
export class RequestNew {
  private readonly catalog = inject(CatalogService);
  private readonly requests = inject(RequestService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Paràmetres de la URL (?llibre=…&exemplar=…), com a inputs (withComponentInputBinding). */
  readonly llibre = input('', { transform: queryParam });
  readonly exemplar = input('', { transform: queryParam });

  private readonly state = toSignal(
    toObservable(this.llibre).pipe(
      switchMap((slug) =>
        ((slug ? this.catalog.book(slug) : of(null)) as Observable<Book | null>).pipe(
          map((book): LoadState<Book> => (book ? { status: 'ok', data: book } : { status: 'error', notFound: true })),
          catchError((e: HttpErrorResponse) => of<LoadState<Book>>({ status: 'error', notFound: e.status === 404 })),
          startWith<LoadState<Book>>({ status: 'loading' }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as LoadState<Book> },
  );

  protected readonly loading = computed(() => this.state().status === 'loading');
  protected readonly failed = computed(() => {
    const state = this.state();
    return state.status === 'error' && !state.notFound;
  });
  protected readonly book = computed(() => {
    const state = this.state();
    return state.status === 'ok' ? state.data : null;
  });
  protected readonly copy = computed(
    () => this.book()?.copies?.find((copy) => copy.id_copy === Number(this.exemplar())) ?? null,
  );
  protected readonly notFound = computed(() => {
    const state = this.state();
    return (state.status === 'error' && !!state.notFound) || (state.status === 'ok' && !this.copy());
  });

  /** Per què no es pot sol·licitar (o null si es pot). */
  protected readonly blocked = computed<'own' | 'requested' | 'unavailable' | null>(() => {
    const copy = this.copy();
    if (!copy) {
      return null;
    }
    if (copy.owner?.id_user === this.auth.user()?.id_user) {
      return 'own';
    }
    if (copy.my_request) {
      return 'requested';
    }
    return copy.status === 'disponible' ? null : 'unavailable';
  });

  protected readonly ownerName = computed(() => firstName(this.copy()?.owner));
  protected readonly isLoan = computed(() => this.copy()?.mode === 'prestec');
  protected readonly messagePlaceholder = computed(
    () => `Hola, ${this.ownerName()}! M'agradaria llegir-lo. Quan et va bé quedar?`,
  );
  protected readonly weekOptions = computed(() => {
    const max = this.copy()?.max_loan_weeks ?? 0;
    return LOAN_WEEKS.filter((weeks) => weeks <= max);
  });

  protected readonly form = new FormGroup({
    loan_weeks: new FormControl<number | null>(null),
    message: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(1000)] }),
  });

  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly serverErrors = signal<Record<string, string[]>>({});

  protected submit(event: Event): void {
    event.preventDefault();
    const copy = this.copy();
    if (!copy || this.saving()) {
      return;
    }
    this.error.set(null);
    this.serverErrors.set({});

    // La durada només és obligatòria en préstec
    const weeks = this.form.controls.loan_weeks;
    weeks.setValidators(this.isLoan() ? Validators.required : null);
    weeks.updateValueAndValidity();

    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.focusAfterRender('[aria-invalid="true"]');
      return;
    }

    this.saving.set(true);
    const value = this.form.getRawValue();
    this.requests
      .create({
        id_copy: copy.id_copy,
        loan_weeks: this.isLoan() ? value.loan_weeks : null,
        message: value.message.trim(),
      })
      .subscribe({
        next: (request) =>
          this.router.navigate(['/sollicituds', request.id_book_request], { state: { sent: true } }),
        error: (e: HttpErrorResponse) => {
          this.saving.set(false);
          if (e.status === 422 && e.error?.errors) {
            this.serverErrors.set(e.error.errors);
            this.focusAfterRender('[aria-invalid="true"]');
          } else if (e.status === 409 || e.status === 403) {
            this.error.set(e.error?.message ?? 'Ara no es pot sol·licitar aquest exemplar.');
          } else {
            this.error.set("No s'ha pogut enviar la sol·licitud. Torna-ho a provar més tard.");
          }
        },
      });
  }

  protected showError(field: 'loan_weeks' | 'message'): boolean {
    const control = this.form.controls[field];
    return (control.invalid && control.touched) || !!this.serverErrors()[field];
  }

  protected serverError(field: 'loan_weeks' | 'message'): string | null {
    return this.serverErrors()[field]?.[0] ?? null;
  }

  private focusAfterRender(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }
}
