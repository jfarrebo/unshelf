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
import { Params, RouterLink } from '@angular/router';
import { Subject, catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';
import { Pagination } from '../../core/components/pagination/pagination';
import { RequestCard } from '../../core/components/request-card/request-card';
import { ACTIVE_REQUEST_STATUSES } from '../../core/models/book';
import {
  CLOSED_STATUSES,
  IN_PROGRESS_STATUSES,
  RequestList,
  RequestTab,
} from '../../core/models/book-request';
import { LoadState } from '../../core/models/load-state';
import { RequestService } from '../../core/services/request.service';
import { queryParam } from '../../core/utils/query-param';

/**
 * Les meves sol·licituds (Figma «Sol·licituds · Enviades / Rebudes»). Ruta /sollicituds?tipus=…&pagina=….
 *
 * Dues pestanyes (enllaços amb ?tipus=, perquè «enrere» i compartir funcionin) i, a cada una,
 * tres seccions: pendents («Esperant resposta» / «Per revisar»), en curs i historial.
 * Es fan dues peticions: les actives (pendents i en curs, que són poques) i l'historial, paginat.
 * Després de cada acció es tornen a carregar, perquè la targeta canviï de secció.
 */
@Component({
  selector: 'app-requests',
  imports: [RouterLink, RequestCard, Pagination],
  templateUrl: './requests.html',
})
export class Requests {
  private readonly requests = inject(RequestService);
  private readonly injector = inject(Injector);

  /** Paràmetres de la URL (withComponentInputBinding). */
  readonly tipus = input('', { transform: queryParam });
  readonly pagina = input('', { transform: queryParam });

  protected readonly tab = computed<RequestTab>(() => (this.tipus() === 'rebudes' ? 'rebudes' : 'enviades'));
  private readonly page = computed(() => Math.max(1, Number(this.pagina()) || 1));

  private readonly reload$ = new Subject<void>();
  private readonly notice = viewChild<ElementRef<HTMLElement>>('notice');
  private readonly historyTitle = viewChild<ElementRef<HTMLElement>>('historyTitle');

  private readonly activeState = toSignal(
    combineLatest([toObservable(this.tab), this.reload$.pipe(startWith(undefined))]).pipe(
      switchMap(([tab]) => this.load(this.requests.list(tab, ACTIVE_REQUEST_STATUSES))),
    ),
    { initialValue: { status: 'loading' } as LoadState<RequestList> },
  );

  private readonly historyState = toSignal(
    combineLatest([toObservable(this.tab), toObservable(this.page), this.reload$.pipe(startWith(undefined))]).pipe(
      switchMap(([tab, page]) => this.load(this.requests.list(tab, CLOSED_STATUSES, page))),
    ),
    { initialValue: { status: 'loading' } as LoadState<RequestList> },
  );

  /** Les dades anteriors es mantenen mentre es recarrega (sense parpelleig després d'una acció). */
  private readonly active = linkedSignal<LoadState<RequestList>, RequestList | null>({
    source: this.activeState,
    computation: (state, previous) => (state.status === 'ok' ? state.data : (previous?.value ?? null)),
  });
  protected readonly history = linkedSignal<LoadState<RequestList>, RequestList | null>({
    source: this.historyState,
    computation: (state, previous) => (state.status === 'ok' ? state.data : (previous?.value ?? null)),
  });

  protected readonly loading = computed(() => !this.active() && this.activeState().status === 'loading');
  protected readonly failed = computed(
    () => this.activeState().status === 'error' || this.historyState().status === 'error',
  );

  protected readonly counts = computed(() => this.active()?.counts ?? { enviades: 0, rebudes: 0 });
  protected readonly pending = computed(() => (this.active()?.data ?? []).filter((r) => r.status === 'pendent'));
  protected readonly inProgress = computed(() =>
    (this.active()?.data ?? []).filter((r) => IN_PROGRESS_STATUSES.includes(r.status)),
  );
  protected readonly closed = computed(() => this.history()?.data ?? []);
  protected readonly isEmpty = computed(
    () => !!this.active() && !!this.history() && !this.pending().length && !this.inProgress().length && !this.closed().length,
  );

  /** Confirmació de l'última acció (la targeta pot haver canviat de secció). */
  protected readonly lastAction = signal<string | null>(null);

  protected readonly paramsForPage = (page: number): Params => ({ tipus: this.tab(), pagina: page });

  protected onSucceeded(message: string): void {
    this.lastAction.set(message);
    this.reload$.next();
    // El botó que ha obert el diàleg pot desaparèixer: el focus va a la confirmació
    afterNextRender(() => this.notice()?.nativeElement.focus(), { injector: this.injector });
  }

  protected onPageChange(): void {
    afterNextRender(() => this.historyTitle()?.nativeElement.focus(), { injector: this.injector });
  }

  protected retry(): void {
    this.reload$.next();
  }

  protected pendingDescription(): string {
    const n = this.pending().length;
    if (this.tab() === 'rebudes') {
      return `${n === 1 ? '1 persona espera' : `${n} persones esperen`} la teva resposta. Tu decideixes amb qui comparteixes.`;
    }
    return `Tens ${n === 1 ? '1 sol·licitud pendent' : `${n} sol·licituds pendents`}. Quan et responguin, ho veuràs aquí.`;
  }

  private load(request$: ReturnType<RequestService['list']>) {
    return request$.pipe(
      map((data): LoadState<RequestList> => ({ status: 'ok', data })),
      catchError((e: HttpErrorResponse) => of<LoadState<RequestList>>({ status: 'error', notFound: e.status === 404 })),
      startWith<LoadState<RequestList>>({ status: 'loading' }),
    );
  }
}
