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
import { BookCover } from '../../../core/components/book-cover/book-cover';
import { Pagination } from '../../../core/components/pagination/pagination';
import { ReasonDialog } from '../../../core/components/reason-dialog/reason-dialog';
import { AdminCopyList, CopyFilter, copyReference } from '../../../core/models/admin';
import { Copy, CopyStatus } from '../../../core/models/book';
import { MODE_LABELS, STATUS_LABELS } from '../../../core/models/labels';
import { LoadState } from '../../../core/models/load-state';
import { AdminService } from '../../../core/services/admin.service';
import { queryParam } from '../../../core/utils/query-param';

const FILTERS: { value: CopyFilter; label: string; count: keyof AdminCopyList['counts'] }[] = [
  { value: '', label: 'Tots', count: 'tots' },
  { value: 'retirats', label: 'Retirats', count: 'retirats' },
];

/** Estats en què l'administració pot retirar un exemplar (si no, l'API retorna 409). */
const REMOVABLE: CopyStatus[] = ['disponible', 'pausat', 'reservat'];

/**
 * Pestanya «Exemplars» de la moderació (Figma «Administració · Exemplars»).
 *
 * - Cerca pel títol, el propietari o la referència (EX-0004); filtre «Retirats». Tot va a la URL.
 * - Retirar demana el motiu (ReasonDialog): l'exemplar deixa de sortir al catàleg, les sol·licituds
 *   pendents es rebutgen i la reserva es cancel·la. Restaurar és directe.
 * - En préstec o cedit no es pot retirar: s'explica per què en lloc del botó.
 */
@Component({
  selector: 'app-copies-tab',
  imports: [RouterLink, DatePipe, BookCover, Pagination, ReasonDialog],
  templateUrl: './copies-tab.html',
  host: { class: 'admin-tab' },
})
export class CopiesTab {
  private readonly admin = inject(AdminService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  readonly q = input('', { transform: queryParam });
  readonly filtre = input('', { transform: queryParam });
  readonly pagina = input('', { transform: queryParam });

  protected readonly filters = FILTERS;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly modeLabels = MODE_LABELS;
  protected readonly reference = copyReference;
  protected readonly filter = computed<CopyFilter>(() => (this.filtre() === 'retirats' ? 'retirats' : ''));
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
        this.admin.copies(q, filter, page).pipe(
          map((data): LoadState<AdminCopyList> => ({ status: 'ok', data })),
          catchError(() => of<LoadState<AdminCopyList>>({ status: 'error' })),
          startWith<LoadState<AdminCopyList>>({ status: 'loading' }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as LoadState<AdminCopyList> },
  );

  /** Les dades anteriors es mantenen mentre es recarrega. */
  protected readonly list = linkedSignal<LoadState<AdminCopyList>, AdminCopyList | null>({
    source: this.state,
    computation: (state, previous) => (state.status === 'ok' ? state.data : (previous?.value ?? null)),
  });
  protected readonly loading = computed(() => !this.list() && this.state().status === 'loading');
  protected readonly failed = computed(() => this.state().status === 'error');
  protected readonly copies = computed(() => this.list()?.data ?? []);
  protected readonly counts = computed(() => this.list()?.counts ?? { tots: 0, retirats: 0 });

  protected readonly paramsForPage = (page: number): Params => this.params({ pagina: page });

  protected readonly lastAction = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  private readonly notice = viewChild<ElementRef<HTMLElement>>('notice');
  private readonly resultsTitle = viewChild<ElementRef<HTMLElement>>('resultsTitle');

  // --- Retirar (diàleg amb el motiu) i restaurar ---
  private readonly removeDialog = viewChild.required(ReasonDialog);
  protected readonly removing = signal<Copy | null>(null);
  protected readonly saving = signal(false);
  protected readonly restoringId = signal<number | null>(null);

  /** Paràmetres de la URL d'aquesta pestanya; els buits no hi surten. */
  protected params(extra: Params = {}): Params {
    return { pestanya: 'exemplars', q: this.query() || null, filtre: this.filter() || null, pagina: null, ...extra };
  }

  protected search(event: Event, text: string): void {
    event.preventDefault();
    this.router.navigate([], {
      queryParams: { pestanya: 'exemplars', q: text.trim() || null, filtre: this.filter() || null },
    });
  }

  protected onPageChange(): void {
    afterNextRender(() => this.resultsTitle()?.nativeElement.focus(), { injector: this.injector });
  }

  protected retry(): void {
    this.reload$.next();
  }

  protected canRemove(copy: Copy): boolean {
    return REMOVABLE.includes(copy.status);
  }

  /** Retirat: vermell; disponible: verd; la resta, neutre. */
  protected statusTone(status: CopyStatus): string {
    if (status === 'retirat') {
      return 'badge--error';
    }
    return status === 'disponible' ? 'badge--success' : 'badge--secondary';
  }

  protected openRemove(copy: Copy): void {
    this.removing.set(copy);
    this.removeDialog().open();
  }

  /** El diàleg ja ha validat el motiu. */
  protected remove(reason: string): void {
    const copy = this.removing();
    if (!copy) {
      return;
    }
    this.saving.set(true);
    this.admin.removeCopy(copy.id_copy, reason).subscribe({
      next: () => {
        this.saving.set(false);
        this.removeDialog().close();
        this.done(`Has retirat l'exemplar ${this.reference(copy.id_copy)}. Ja no surt al catàleg.`);
      },
      error: (e: HttpErrorResponse) => {
        this.saving.set(false);
        if (e.status === 422 && e.error?.errors?.reason) {
          this.removeDialog().showFieldError(e.error.errors.reason[0]);
        } else {
          // 409: ha canviat d'estat mentrestant (p. ex. ja és en préstec); l'API explica el motiu
          this.removeDialog().showError(e.error?.message ?? "No s'ha pogut retirar l'exemplar. Torna-ho a provar.");
        }
      },
    });
  }

  protected restore(copy: Copy): void {
    if (this.restoringId()) {
      return;
    }
    this.actionError.set(null);
    this.restoringId.set(copy.id_copy);
    this.admin.restoreCopy(copy.id_copy).subscribe({
      next: () => {
        this.restoringId.set(null);
        this.done(`Has restaurat l'exemplar ${this.reference(copy.id_copy)}. Torna a estar disponible.`);
      },
      error: (e: HttpErrorResponse) => {
        this.restoringId.set(null);
        this.actionError.set(e.error?.message ?? "No s'ha pogut restaurar l'exemplar. Torna-ho a provar.");
        this.reload$.next();
      },
    });
  }

  private done(message: string): void {
    this.lastAction.set(message);
    this.actionError.set(null);
    this.reload$.next();
    // El botó que s'ha fet servir pot desaparèixer (l'exemplar surt del filtre): el focus va a la confirmació
    afterNextRender(() => this.notice()?.nativeElement.focus(), { injector: this.injector });
  }
}
