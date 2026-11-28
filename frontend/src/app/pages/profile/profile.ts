import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, startWith } from 'rxjs';
import { BookCover } from '../../core/components/book-cover/book-cover';
import { Copy, CopyStatus, EDITABLE_COPY_STATUSES } from '../../core/models/book';
import { BookRequest, firstName, otherPerson } from '../../core/models/book-request';
import { LANGUAGE_LABELS, MODE_LABELS, STATUS_LABELS, initials } from '../../core/models/labels';
import { LoadState } from '../../core/models/load-state';
import { AuthService } from '../../core/services/auth.service';
import { CopyService } from '../../core/services/copy.service';
import { RequestService } from '../../core/services/request.service';

/** Dades de «El meu espai», que arriben de quatre peticions en paral·lel. */
interface ProfileData {
  copies: Copy[];
  /** Llibres que tinc en préstec (sol·licituds enviades en préstec). */
  borrowed: BookRequest[];
  /** Sol·licituds rebudes en curs: acceptades (exemplar reservat) o en préstec. */
  lentOut: BookRequest[];
  /** Sol·licituds enviades que esperen resposta i rebudes per revisar. */
  sentPending: number;
  receivedPending: number;
}

/**
 * El meu espai (Figma «Perfil · El meu espai»): el resum de l'usuari.
 * Comptadors, sol·licituds pendents, préstecs en curs (com a lector i com a propietari)
 * i els seus exemplars. No hi ha cap ruta pròpia a l'API: es reutilitzen
 * GET /me/copies i GET /requests filtrat per tipus i estat.
 */
@Component({
  selector: 'app-profile',
  imports: [RouterLink, DatePipe, BookCover],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class Profile {
  private readonly copyService = inject(CopyService);
  private readonly requests = inject(RequestService);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);

  protected readonly languageLabels = LANGUAGE_LABELS;
  protected readonly modeLabels = MODE_LABELS;
  protected readonly firstName = firstName;
  protected readonly otherPerson = otherPerson;

  private readonly state = toSignal(
    forkJoin({
      copies: this.copyService.mine(),
      borrowed: this.requests.list('enviades', ['en_prestec']),
      lentOut: this.requests.list('rebudes', ['acceptada', 'en_prestec']),
      sentPending: this.requests.list('enviades', ['pendent']),
    }).pipe(
      map(({ copies, borrowed, lentOut, sentPending }): LoadState<ProfileData> => ({
        status: 'ok',
        data: {
          copies,
          borrowed: borrowed.data,
          lentOut: lentOut.data,
          sentPending: sentPending.meta.total,
          receivedPending: sentPending.counts.rebudes, // l'API ja dona les rebudes pendents
        },
      })),
      catchError(() => of<LoadState<ProfileData>>({ status: 'error' })),
      startWith<LoadState<ProfileData>>({ status: 'loading' }),
    ),
    { requireSync: true },
  );

  protected readonly loading = computed(() => this.state().status === 'loading');
  protected readonly failed = computed(() => this.state().status === 'error');
  private readonly data = computed(() => {
    const state = this.state();
    return state.status === 'ok' ? state.data : null;
  });

  protected readonly userInitials = computed(() => initials(this.auth.user()?.name ?? ''));

  /** Els exemplars cedits ja no són de l'usuari: no surten a la llista ni als comptadors. */
  protected readonly copies = computed(() => (this.data()?.copies ?? []).filter((copy) => copy.status !== 'cedit'));
  protected readonly availableCount = computed(
    () => this.copies().filter((copy) => copy.status === 'disponible').length,
  );

  protected readonly borrowed = computed(() => this.data()?.borrowed ?? []);
  /** «He deixat»: només els préstecs en curs (les acceptades encara no s'han entregat). */
  protected readonly lent = computed(() => (this.data()?.lentOut ?? []).filter((r) => r.status === 'en_prestec'));
  protected readonly sentPending = computed(() => this.data()?.sentPending ?? 0);
  protected readonly receivedPending = computed(() => this.data()?.receivedPending ?? 0);

  /** Exemplar reservat o en préstec → la seva sol·licitud, per a l'enllaç «Veure el préstec». */
  private readonly requestByCopy = computed(
    () => new Map((this.data()?.lentOut ?? []).map((request) => [request.copy?.id_copy, request])),
  );

  requestFor(copy: Copy): BookRequest | undefined {
    return this.requestByCopy().get(copy.id_copy);
  }

  canEdit(copy: Copy): boolean {
    return EDITABLE_COPY_STATUSES.includes(copy.status);
  }

  /** Des del punt de vista del propietari, un exemplar en préstec està «Deixat» (Figma). */
  statusLabel(status: CopyStatus): string {
    return status === 'en_prestec' ? 'Deixat' : STATUS_LABELS[status];
  }

  statusTone(status: CopyStatus): string {
    if (status === 'disponible') {
      return 'badge--secondary';
    }
    return status === 'pausat' ? 'badge--warning' : 'badge--info';
  }

  /** «1 exemplar publicat · 1 disponible» / «3 exemplars publicats · 2 disponibles». */
  protected readonly copiesSummary = computed(() => {
    const total = this.copies().length;
    const available = this.availableCount();
    return `${total} ${total === 1 ? 'exemplar publicat' : 'exemplars publicats'} · ${available} ${
      available === 1 ? 'disponible' : 'disponibles'
    }`;
  });

  logout(): void {
    this.auth.logout().subscribe(() => this.router.navigate(['/']));
  }
}
