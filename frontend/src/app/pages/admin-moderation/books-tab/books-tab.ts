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
import { AdminBookList, BookFilter } from '../../../core/models/admin';
import { Book } from '../../../core/models/book';
import { LANGUAGE_LABELS } from '../../../core/models/labels';
import { LoadState } from '../../../core/models/load-state';
import { AdminService } from '../../../core/services/admin.service';
import { queryParam } from '../../../core/utils/query-param';

const FILTERS: { value: BookFilter; label: string; count: keyof AdminBookList['counts'] }[] = [
  { value: '', label: 'Tots', count: 'tots' },
  { value: 'destacats', label: 'Destacats', count: 'destacats' },
];

/**
 * Pestanya «Llibres» de la moderació (Figma «Administració · Llibres»).
 *
 * - Cerca per títol, autoria o ISBN; filtre «Destacats». Tot va a la URL.
 * - Cada llibre: enllaç a la fitxa pública, «Edita la fitxa» i destacar-lo a l'inici o treure'l
 *   (directe: es pot desfer). Després es torna a carregar la llista (els destacats van primer).
 */
@Component({
  selector: 'app-books-tab',
  imports: [RouterLink, BookCover, Pagination],
  templateUrl: './books-tab.html',
  host: { class: 'admin-tab' },
})
export class BooksTab {
  private readonly admin = inject(AdminService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  readonly q = input('', { transform: queryParam });
  readonly filtre = input('', { transform: queryParam });
  readonly pagina = input('', { transform: queryParam });

  protected readonly filters = FILTERS;
  protected readonly languageLabels = LANGUAGE_LABELS;
  protected readonly filter = computed<BookFilter>(() => (this.filtre() === 'destacats' ? 'destacats' : ''));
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
        this.admin.books(q, filter, page).pipe(
          map((data): LoadState<AdminBookList> => ({ status: 'ok', data })),
          catchError(() => of<LoadState<AdminBookList>>({ status: 'error' })),
          startWith<LoadState<AdminBookList>>({ status: 'loading' }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as LoadState<AdminBookList> },
  );

  /** Les dades anteriors es mantenen mentre es recarrega. */
  protected readonly list = linkedSignal<LoadState<AdminBookList>, AdminBookList | null>({
    source: this.state,
    computation: (state, previous) => (state.status === 'ok' ? state.data : (previous?.value ?? null)),
  });
  protected readonly loading = computed(() => !this.list() && this.state().status === 'loading');
  protected readonly failed = computed(() => this.state().status === 'error');
  protected readonly books = computed(() => this.list()?.data ?? []);
  protected readonly counts = computed(() => this.list()?.counts ?? { tots: 0, destacats: 0 });

  protected readonly paramsForPage = (page: number): Params => this.params({ pagina: page });

  protected readonly lastAction = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  /** Llibre que s'està destacant o traient (per desactivar-ne el botó). */
  protected readonly busyId = signal<number | null>(null);
  private readonly notice = viewChild<ElementRef<HTMLElement>>('notice');
  private readonly resultsTitle = viewChild<ElementRef<HTMLElement>>('resultsTitle');

  /** Paràmetres de la URL d'aquesta pestanya; els buits no hi surten. */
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

  protected toggleFeatured(book: Book): void {
    if (this.busyId()) {
      return;
    }
    this.actionError.set(null);
    this.busyId.set(book.id_book);
    this.admin.featureBook(book.id_book, !book.is_featured).subscribe({
      next: (updated) => {
        this.busyId.set(null);
        this.lastAction.set(
          updated.is_featured
            ? `«${updated.title}» ja surt als destacats de l'inici.`
            : `«${updated.title}» ja no surt als destacats de l'inici.`,
        );
        this.reload$.next();
        // El llibre pot canviar de lloc (els destacats van primer) o sortir del filtre
        afterNextRender(() => this.notice()?.nativeElement.focus(), { injector: this.injector });
      },
      error: (e: HttpErrorResponse) => {
        this.busyId.set(null);
        this.actionError.set(e.error?.message ?? "No s'ha pogut canviar el destacat. Torna-ho a provar.");
      },
    });
  }
}
