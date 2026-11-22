import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';
import { CopyFields, copyDataFrom, createCopyForm, patchCopyForm } from '../../core/components/copy-fields/copy-fields';
import { PhotoField } from '../../core/components/photo-field/photo-field';
import { Copy, EDITABLE_COPY_STATUSES } from '../../core/models/book';
import { STATUS_LABELS } from '../../core/models/labels';
import { LoadState } from '../../core/models/load-state';
import { AuthService } from '../../core/services/auth.service';
import { CopyService } from '../../core/services/copy.service';

/**
 * Edita l'exemplar (Figma «Llibres · Edita l'exemplar»). Ruta /exemplars/:id/editar.
 *
 * Carrega l'exemplar (GET /copies/{id}: 403 si no és de l'usuari, 404 si no existeix) i permet
 * canviar-ne les dades, mostrar-lo o amagar-lo del catàleg (disponible ↔ pausat), canviar la foto
 * i eliminar-lo. Només es pot editar si està disponible o pausat; si no, l'API respon 409.
 */
@Component({
  selector: 'app-copy-edit',
  imports: [ReactiveFormsModule, RouterLink, CopyFields, PhotoField],
  templateUrl: './copy-edit.html',
})
export class CopyEdit {
  private readonly copies = inject(CopyService);
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** :id de la ruta (withComponentInputBinding). */
  readonly id = input.required<string>();

  private readonly deleteDialog = viewChild<ElementRef<HTMLDialogElement>>('deleteDialog');
  private readonly retry$ = new Subject<void>();

  private readonly state = toSignal(
    combineLatest([toObservable(this.id), this.retry$.pipe(startWith(undefined))]).pipe(
      switchMap(([id]) =>
        this.copies.get(Number(id)).pipe(
          map((copy): LoadState<Copy> => ({ status: 'ok', data: copy })),
          catchError((error: HttpErrorResponse) =>
            of<LoadState<Copy>>({
              status: 'error',
              notFound: error.status === 404,
              forbidden: error.status === 403,
            }),
          ),
          startWith<LoadState<Copy>>({ status: 'loading' }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as LoadState<Copy> },
  );

  protected readonly loading = computed(() => this.state().status === 'loading');
  protected readonly notFound = computed(() => {
    const state = this.state();
    return state.status === 'error' && !!state.notFound;
  });
  protected readonly forbidden = computed(() => {
    const state = this.state();
    return state.status === 'error' && !!state.forbidden;
  });
  protected readonly failed = computed(
    () => this.state().status === 'error' && !this.notFound() && !this.forbidden(),
  );

  /** L'exemplar carregat; després de desar, s'hi posen les dades noves. */
  protected readonly copy = linkedSignal(() => {
    const state = this.state();
    return state.status === 'ok' ? state.data : null;
  });

  protected readonly editable = computed(() => {
    const copy = this.copy();
    return !!copy && EDITABLE_COPY_STATUSES.includes(copy.status);
  });
  protected readonly statusLabel = computed(() => {
    const copy = this.copy();
    return copy ? STATUS_LABELS[copy.status].toLowerCase() : '';
  });
  protected readonly pendingRequests = computed(() => this.copy()?.pending_requests_count ?? 0);
  protected readonly city = computed(() => this.auth.user()?.city ?? '');

  protected readonly copyForm = createCopyForm();
  /** «Mostra l'exemplar com a disponible»: marcat = disponible, desmarcat = pausat. */
  protected readonly available = new FormControl(true, { nonNullable: true });
  protected readonly photo = signal<File | null>(null);

  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly deleting = signal(false);
  protected readonly deleted = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly serverErrors = signal<Record<string, string[]>>({});

  constructor() {
    // Omple el formulari amb l'exemplar; si no es pot editar, el desactiva
    effect(() => {
      const copy = this.copy();
      if (!copy) {
        return;
      }
      patchCopyForm(this.copyForm, copy);
      this.available.setValue(copy.status === 'disponible');
      if (!EDITABLE_COPY_STATUSES.includes(copy.status)) {
        this.copyForm.disable();
        this.available.disable();
      }
    });
  }

  protected retry(): void {
    this.retry$.next();
  }

  protected save(event: Event): void {
    event.preventDefault();
    const copy = this.copy();
    if (!copy || this.saving()) {
      return;
    }
    this.saved.set(false);
    this.error.set(null);
    this.serverErrors.set({});
    this.copyForm.markAllAsTouched();
    if (this.copyForm.invalid) {
      this.focusAfterRender('[aria-invalid="true"]');
      return;
    }

    const status = this.available.value ? 'disponible' : 'pausat';
    const photo = this.photo();

    this.saving.set(true);
    this.copies
      .update(copy.id_copy, copyDataFrom(this.copyForm))
      .pipe(
        // Mostrar o amagar l'exemplar i la foto són peticions a part, només si han canviat
        switchMap((updated) => (updated.status !== status ? this.copies.setStatus(copy.id_copy, status) : of(updated))),
        switchMap((updated) => (photo ? this.copies.uploadPhoto(copy.id_copy, photo) : of(updated))),
      )
      .subscribe({
        next: (updated) => {
          this.copy.set({ ...copy, ...updated }); // conserva el recompte de sol·licituds pendents
          this.photo.set(null);
          this.saving.set(false);
          this.saved.set(true);
        },
        error: (e: HttpErrorResponse) => {
          this.saving.set(false);
          if (e.status === 422 && e.error?.errors) {
            this.serverErrors.set(e.error.errors);
            this.focusAfterRender('[aria-invalid="true"]');
          } else if (e.status === 409) {
            this.error.set(e.error?.message ?? 'Aquest exemplar no es pot modificar ara.');
          } else {
            this.error.set("No s'han pogut desar els canvis. Torna-ho a provar més tard.");
          }
        },
      });
  }

  protected openDelete(): void {
    this.deleteDialog()?.nativeElement.showModal();
  }

  protected closeDelete(): void {
    this.deleteDialog()?.nativeElement.close();
  }

  protected confirmDelete(): void {
    const copy = this.copy();
    if (!copy) {
      return;
    }
    this.deleting.set(true);
    this.copies.remove(copy.id_copy).subscribe({
      next: () => {
        this.closeDelete();
        this.deleting.set(false);
        this.deleted.set(true);
        this.focusAfterRender('h1');
      },
      error: (e: HttpErrorResponse) => {
        this.closeDelete();
        this.deleting.set(false);
        this.error.set(
          e.status === 409
            ? (e.error?.message ?? 'Aquest exemplar no es pot eliminar ara.')
            : "No s'ha pogut eliminar l'exemplar. Torna-ho a provar més tard.",
        );
      },
    });
  }

  private focusAfterRender(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }
}
