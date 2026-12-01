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
import { Params, Router, RouterLink } from '@angular/router';
import { Subject, catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';
import { Pagination } from '../../core/components/pagination/pagination';
import { ReasonDialog } from '../../core/components/reason-dialog/reason-dialog';
import { AdminUser, AdminUserList, UserFilter } from '../../core/models/admin';
import { initials } from '../../core/models/labels';
import { LoadState } from '../../core/models/load-state';
import { AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { queryParam } from '../../core/utils/query-param';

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
 * - Bloquejar demana el motiu en un diàleg (ReasonDialog, compartit amb la retirada d'exemplars);
 *   desbloquejar és directe (es pot desfer).
 * - Canviar el rol (F7.02) demana confirmació en un diàleg natiu. El compte propi no es pot canviar
 *   (així sempre queda almenys un administrador) i un compte bloquejat no es pot fer administrador.
 * - Després de cada acció es torna a carregar la llista: l'usuari pot sortir del filtre actual
 *   i els comptadors canvien. El focus va a la confirmació.
 */
@Component({
  selector: 'app-admin-users',
  imports: [RouterLink, DatePipe, Pagination, ReasonDialog],
  templateUrl: './admin-users.html',
  styleUrl: './admin-users.scss',
})
export class AdminUsers {
  private readonly admin = inject(AdminService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly auth = inject(AuthService);

  /** Paràmetres de la URL (withComponentInputBinding). */
  readonly q = input('', { transform: queryParam });
  readonly filtre = input('', { transform: queryParam });
  readonly pagina = input('', { transform: queryParam });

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
  private readonly blockDialog = viewChild.required(ReasonDialog);
  protected readonly blocking = signal<AdminUser | null>(null);
  protected readonly saving = signal(false);
  /** Usuari que s'està desbloquejant (per desactivar-ne el botó). */
  protected readonly unblockingId = signal<number | null>(null);

  // --- Canviar el rol (diàleg de confirmació) ---
  private readonly roleDialog = viewChild<ElementRef<HTMLDialogElement>>('roleDialog');
  /** Usuari al qual es canvia el rol (el diàleg en mostra el nom i què canvia). */
  protected readonly roleChanging = signal<AdminUser | null>(null);
  protected readonly roleSaving = signal(false);
  protected readonly roleError = signal<string | null>(null);

  protected initials = initials;

  /** El compte de l'administrador que ha iniciat la sessió: no en pot canviar el rol. */
  protected isSelf(user: AdminUser): boolean {
    return user.id_user === this.auth.user()?.id_user;
  }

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
    this.blockDialog().open();
  }

  /** El diàleg ja ha validat el motiu. */
  protected block(reason: string): void {
    const user = this.blocking();
    if (!user) {
      return;
    }
    this.saving.set(true);
    this.admin.blockUser(user.id_user, reason).subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.blockDialog().close();
        this.done(`Has bloquejat ${updated.name}. S'han tancat totes les seves sessions.`);
      },
      error: (e: HttpErrorResponse) => {
        this.saving.set(false);
        if (e.status === 422 && e.error?.errors?.reason) {
          this.blockDialog().showFieldError(e.error.errors.reason[0]);
        } else {
          // 409: és un administrador o ja estava bloquejat (l'API explica el motiu)
          this.blockDialog().showError(e.error?.message ?? "No s'ha pogut bloquejar l'usuari. Torna-ho a provar.");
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

  protected openRole(user: AdminUser): void {
    this.roleChanging.set(user);
    this.roleError.set(null);
    this.roleDialog()?.nativeElement.showModal();
  }

  protected closeRole(): void {
    this.roleDialog()?.nativeElement.close();
  }

  protected confirmRole(): void {
    const user = this.roleChanging();
    if (!user || this.roleSaving()) {
      return;
    }
    const role = user.role === 'admin' ? 'user' : 'admin';
    this.roleSaving.set(true);
    this.admin.changeRole(user.id_user, role).subscribe({
      next: (updated) => {
        this.roleSaving.set(false);
        this.closeRole();
        this.done(
          updated.role === 'admin'
            ? `${updated.name} ara és administrador.`
            : `${updated.name} ja no és administrador.`,
        );
      },
      error: (e: HttpErrorResponse) => {
        this.roleSaving.set(false);
        // 409: el compte propi, un compte bloquejat o el rol ja era aquest (l'API explica el motiu)
        this.roleError.set(e.error?.message ?? "No s'ha pogut canviar el rol. Torna-ho a provar.");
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
}
