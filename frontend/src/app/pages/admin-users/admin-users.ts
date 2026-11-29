import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Params, Router, RouterLink } from '@angular/router';
import { Subject, catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';
import { Pagination } from '../../core/components/pagination/pagination';
import { AdminUser, AdminUserList, UserFilter } from '../../core/models/admin';
import { initials } from '../../core/models/labels';
import { LoadState } from '../../core/models/load-state';
import { AdminService } from '../../core/services/admin.service';

/** Filtres en píndola (Figma «Tots / Actius / Bloquejats»). */
const FILTERS: { value: UserFilter; label: string; count: keyof AdminUserList['counts'] }[] = [
  { value: '', label: 'Tots', count: 'tots' },
  { value: 'actius', label: 'Actius', count: 'actius' },
  { value: 'bloquejats', label: 'Bloquejats', count: 'bloquejats' },
];

/**
 * Gestió d'usuaris (Figma «Administració · Usuaris»). Ruta /admin/usuaris?q=…&filtre=…&pagina=….
 *
 * - Cerca per nom o correu i filtres; tot va a la URL (enrere i compartir funcionen).
 * - Bloquejar demana el motiu en un diàleg; desbloquejar és directe (es pot desfer).
 * - Després de cada acció es torna a carregar la llista: l'usuari pot sortir del filtre actual
 *   i els comptadors canvien. El focus va a la confirmació.
 */
@Component({
  selector: 'app-admin-users',
  imports: [RouterLink, DatePipe, ReactiveFormsModule, Pagination],
  templateUrl: './admin-users.html',
  styleUrl: './admin-users.scss',
})
export class AdminUsers {
  private readonly admin = inject(AdminService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  /** Paràmetres de la URL (withComponentInputBinding). */
  readonly q = input<string>('');
  readonly filtre = input<string>('');
  readonly pagina = input<string>('');

  protected readonly filters = FILTERS;
  protected readonly filter = computed<UserFilter>(() =>
    FILTERS.some((f) => f.value === this.filtre()) ? (this.filtre() as UserFilter) : '',
  );
  private readonly page = computed(() => Math.max(1, Number(this.pagina()) || 1));
  protected readonly query = computed(() => this.q().trim());

  private readonly reload$ = new Subject<void>();

  private readonly state = toSignal(
    combineLatest([
      toObservable(this.query),
      toObservable(this.filter),
      toObservable(this.page),
      this.reload$.pipe(startWith(undefined)),
    ]).pipe(
      switchMap(([q, filter, page]) =>
        this.admin.users(q, filter, page).pipe(
          map((data): LoadState<AdminUserList> => ({ status: 'ok', data })),
          catchError(() => of<LoadState<AdminUserList>>({ status: 'error' })),
          startWith<LoadState<AdminUserList>>({ status: 'loading' }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as LoadState<AdminUserList> },
  );

  /** Les dades anteriors es mantenen mentre es recarrega (sense parpelleig després d'una acció). */
  protected readonly list = linkedSignal<LoadState<AdminUserList>, AdminUserList | null>({
    source: this.state,
    computation: (state, previous) => (state.status === 'ok' ? state.data : (previous?.value ?? null)),
  });
  protected readonly loading = computed(() => !this.list() && this.state().status === 'loading');
  protected readonly failed = computed(() => this.state().status === 'error');
  protected readonly users = computed(() => this.list()?.data ?? []);
  protected readonly counts = computed(() => this.list()?.counts ?? { tots: 0, actius: 0, bloquejats: 0 });

  protected readonly paramsForPage = (page: number): Params => this.params({ pagina: page });

  // --- Confirmació de l'última acció ---
  protected readonly lastAction = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  private readonly notice = viewChild<ElementRef<HTMLElement>>('notice');
  private readonly resultsTitle = viewChild<ElementRef<HTMLElement>>('resultsTitle');

  // --- Bloquejar (diàleg amb el motiu) ---
  private readonly blockDialog = viewChild<ElementRef<HTMLDialogElement>>('blockDialog');
  protected readonly blocking = signal<AdminUser | null>(null);
  protected readonly reason = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(255)],
  });
  protected readonly reasonError = signal<string | null>(null);
  protected readonly dialogError = signal<string | null>(null);
  protected readonly saving = signal(false);
  /** Usuari que s'està desbloquejant (per desactivar-ne el botó). */
  protected readonly unblockingId = signal<number | null>(null);

  protected initials = initials;

  /** Paràmetres de la URL; els buits no hi surten. */
  protected params(extra: Params = {}): Params {
    return { q: this.query() || null, filtre: this.filter() || null, pagina: null, ...extra };
  }

  protected search(event: Event, text: string): void {
    event.preventDefault();
    this.router.navigate([], { queryParams: { q: text.trim() || null, filtre: this.filter() || null } });
  }

  protected onPageChange(): void {
    afterNextRender(() => this.resultsTitle()?.nativeElement.focus(), { injector: this.injector });
  }

  protected retry(): void {
    this.reload$.next();
  }

  protected openBlock(user: AdminUser): void {
    this.blocking.set(user);
    this.reason.reset();
    this.reasonError.set(null);
    this.dialogError.set(null);
    this.blockDialog()?.nativeElement.showModal();
  }

  protected closeBlock(): void {
    this.blockDialog()?.nativeElement.close();
  }

  protected showReasonError(): boolean {
    return (this.reason.invalid && this.reason.touched) || !!this.reasonError();
  }

  protected block(): void {
    const user = this.blocking();
    if (!user || this.saving()) {
      return;
    }
    this.reasonError.set(null);
    this.dialogError.set(null);
    this.reason.markAsTouched();
    if (this.reason.invalid || !this.reason.value.trim()) {
      this.reason.setErrors({ required: true });
      this.focusAfterRender('#block-reason');
      return;
    }

    this.saving.set(true);
    this.admin.blockUser(user.id_user, this.reason.value.trim()).subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.closeBlock();
        this.done(`Has bloquejat ${updated.name}. S'han tancat totes les seves sessions.`);
      },
      error: (e: HttpErrorResponse) => {
        this.saving.set(false);
        if (e.status === 422 && e.error?.errors?.reason) {
          this.reasonError.set(e.error.errors.reason[0]);
          this.focusAfterRender('#block-reason');
        } else {
          // 409: és un administrador o ja estava bloquejat (l'API explica el motiu)
          this.dialogError.set(e.error?.message ?? "No s'ha pogut bloquejar l'usuari. Torna-ho a provar.");
        }
      },
    });
  }

  protected unblock(user: AdminUser): void {
    if (this.unblockingId()) {
      return;
    }
    this.actionError.set(null);
    this.unblockingId.set(user.id_user);
    this.admin.unblockUser(user.id_user).subscribe({
      next: (updated) => {
        this.unblockingId.set(null);
        this.done(`Has desbloquejat ${updated.name}. Ja pot tornar a iniciar la sessió.`);
      },
      error: (e: HttpErrorResponse) => {
        this.unblockingId.set(null);
        this.actionError.set(e.error?.message ?? "No s'ha pogut desbloquejar l'usuari. Torna-ho a provar.");
        this.reload$.next();
      },
    });
  }

  private done(message: string): void {
    this.lastAction.set(message);
    this.actionError.set(null);
    this.reload$.next();
    // El botó que s'ha fet servir pot desaparèixer (l'usuari surt del filtre): el focus va a la confirmació
    afterNextRender(() => this.notice()?.nativeElement.focus(), { injector: this.injector });
  }

  private focusAfterRender(selector: string): void {
    afterNextRender(() => document.querySelector<HTMLElement>(selector)?.focus(), { injector: this.injector });
  }
}
