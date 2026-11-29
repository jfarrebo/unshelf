import { Component, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable, catchError, map, of, startWith, switchMap } from 'rxjs';
import { BookCard } from '../../core/components/book-card/book-card';
import { Book } from '../../core/models/book';
import { BookRequest, firstName } from '../../core/models/book-request';
import { CatalogFilters, EMPTY_SHEET_FILTERS } from '../../core/models/catalog-filters';
import { AuthService } from '../../core/services/auth.service';
import { CatalogService } from '../../core/services/catalog.service';
import { RequestService } from '../../core/services/request.service';

/** Llibres que es mostren a l'inici (destacats o a prop teu). */
const BOOKS_SHOWN = 3;

/** Sol·licituds rebudes que esperen resposta: les primeres i el total. */
interface PendingSummary {
  requests: BookRequest[];
  total: number;
}

/** Fotos de la presentació (Pexels, llicència lliure; autors a docs/credits-imatges.md). Decoratives. */
const HERO_PHOTOS = [
  '/images/home/hero-prestatgeria.jpg',
  '/images/home/hero-lectora.jpg',
  '/images/home/hero-lectura.jpg',
  '/images/home/hero-piles.jpg',
];

/**
 * Inici (Figma «Inici · Visitant» i «Inici · Sessió iniciada»). Ruta /.
 *
 * - Visitant: presentació, les tres maneres de compartir, com funciona, llibres destacats
 *   (els primers del catàleg, que ja ordena els destacats primer) i una crida final a registrar-se.
 * - Amb sessió: salutació, llibres a prop (mateixa cerca per zona que el catàleg: codi postal
 *   o ciutat del perfil), sol·licituds rebudes per revisar i una crida a publicar.
 * No cal cap ruta nova a l'API: es reutilitzen GET /books i GET /requests.
 */
@Component({
  selector: 'app-home',
  imports: [RouterLink, BookCard],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private readonly catalog = inject(CatalogService);
  private readonly requests = inject(RequestService);
  protected readonly auth = inject(AuthService);

  protected readonly heroPhotos = HERO_PHOTOS;

  protected readonly greetingName = computed(() => firstName(this.auth.user() ?? undefined));

  /** Visitant: els destacats. Amb sessió: els de la seva zona. null mentre es carreguen. */
  protected readonly books = toSignal(
    toObservable(this.auth.user).pipe(
      switchMap((user) =>
        this.firstBooks(user ? (user.postal_code ?? user.city) : '').pipe(startWith<Book[] | null>(null)),
      ),
    ),
    { initialValue: null },
  );

  /** Només amb sessió: sol·licituds rebudes pendents. */
  protected readonly pending = toSignal(
    toObservable(this.auth.user).pipe(
      switchMap((user): Observable<PendingSummary | null> =>
        user
          ? this.requests.list('rebudes', ['pendent']).pipe(
              map((list) => ({ requests: list.data, total: list.meta.total })),
              catchError(() => of(null)), // si falla, simplement no es mostra l'avís
            )
          : of(null),
      ),
    ),
    { initialValue: null },
  );

  /** «Arnau i Laia volen llegir els teus llibres.» (sense article: no sabem el gènere). */
  protected readonly pendingText = computed(() => {
    const pending = this.pending();
    if (!pending) {
      return '';
    }
    const names = [...new Set(pending.requests.map((request) => firstName(request.requester)))].filter(Boolean);
    if (names.length === 0) {
      return '';
    }
    if (names.length === 1) {
      return `${names[0]} vol llegir ${pending.total === 1 ? 'un dels teus llibres' : 'els teus llibres'}.`;
    }
    const others = names.length - 2;
    const who = others > 0 ? `${names[0]}, ${names[1]} i ${others === 1 ? 'una persona més' : others + ' persones més'}` : `${names[0]} i ${names[1]}`;
    return `${who} volen llegir els teus llibres.`;
  });

  /** Els primers llibres del catàleg (amb zona o sense). Si falla, llista buida. */
  private firstBooks(location: string): Observable<Book[]> {
    const filters: CatalogFilters = { ...EMPTY_SHEET_FILTERS, q: '', location, sort: 'rellevancia', page: 1 };
    return this.catalog.books(filters).pipe(
      map((page) => page.data.slice(0, BOOKS_SHOWN)),
      catchError(() => of([])),
    );
  }
}
