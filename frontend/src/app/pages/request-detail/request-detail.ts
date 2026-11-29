import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { BookCover } from '../../core/components/book-cover/book-cover';
import { RequestActions } from '../../core/components/request-actions/request-actions';
import { ACTIVE_REQUEST_STATUSES, RequestStatus } from '../../core/models/book';
import {
  BookRequest,
  REQUEST_STATUS_LABELS,
  RequestEvent,
  firstName,
  otherPerson,
  requestTerms,
} from '../../core/models/book-request';
import { LoadState } from '../../core/models/load-state';
import { RequestService } from '../../core/services/request.service';
import { Chat } from './chat/chat';

/** Estats tancats: ja no hi ha cap acció possible. */
const CLOSED: RequestStatus[] = ['finalitzada', 'rebutjada', 'cancellada'];

/**
 * Pàgina d'una sol·licitud (/sollicituds/:id). Figma: «Sol·licituds · Confirmació»
 * (en arribar del formulari: «Sol·licitud enviada!») i la capçalera del xat.
 *
 * Mostra el llibre i l'altra persona, l'estat, les accions possibles segons el paper
 * (RequestActions), el xat amb l'altra persona (Chat) i el seguiment (historial de request_events).
 */
@Component({
  selector: 'app-request-detail',
  imports: [RouterLink, DatePipe, BookCover, RequestActions, Chat],
  templateUrl: './request-detail.html',
  styleUrl: './request-detail.scss',
})
export class RequestDetail {
  private readonly requests = inject(RequestService);

  /** :id de la ruta. */
  readonly id = input.required<string>();

  /** En arribar des del formulari, la pàgina fa de confirmació («Sol·licitud enviada!»). */
  protected readonly sent = !!inject(Router).currentNavigation()?.extras.state?.['sent'];

  private readonly state = toSignal(
    toObservable(this.id).pipe(
      switchMap((id) =>
        this.requests.get(Number(id)).pipe(
          map((request): LoadState<BookRequest> => ({ status: 'ok', data: request })),
          catchError((e: HttpErrorResponse) =>
            of<LoadState<BookRequest>>({ status: 'error', notFound: e.status === 404, forbidden: e.status === 403 }),
          ),
          startWith<LoadState<BookRequest>>({ status: 'loading' }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as LoadState<BookRequest> },
  );

  protected readonly loading = computed(() => this.state().status === 'loading');
  protected readonly unavailable = computed(() => {
    const state = this.state();
    return state.status === 'error' && (!!state.notFound || !!state.forbidden);
  });
  protected readonly failed = computed(() => this.state().status === 'error' && !this.unavailable());

  /** La sol·licitud carregada; després de cada acció, s'hi posa la versió nova. */
  protected readonly request = linkedSignal(() => {
    const state = this.state();
    return state.status === 'ok' ? state.data : null;
  });

  protected readonly other = computed(() => {
    const request = this.request();
    return request ? otherPerson(request) : undefined;
  });
  protected readonly otherFirstName = computed(() => firstName(this.other()));
  protected readonly isOwner = computed(() => this.request()?.role === 'propietari');
  /** El xat només admet missatges nous mentre la sol·licitud és activa. */
  protected readonly chatOpen = computed(() => {
    const status = this.request()?.status;
    return !!status && ACTIVE_REQUEST_STATUSES.includes(status);
  });
  protected readonly terms = computed(() => {
    const request = this.request();
    return request ? requestTerms(request) : '';
  });
  protected readonly statusLabel = computed(() => {
    const request = this.request();
    return request ? REQUEST_STATUS_LABELS[request.status] : '';
  });
  protected readonly statusTone = computed(() => {
    const status = this.request()?.status;
    if (status === 'pendent') {
      return 'badge--warning';
    }
    return status && CLOSED.includes(status) ? 'badge--secondary' : 'badge--info';
  });

  /** Historial amb textos llegibles (el més antic primer). */
  protected readonly timeline = computed(() => {
    const request = this.request();
    return (request?.events ?? []).map((event) => ({ ...event, label: this.eventLabel(request!, event) }));
  });

  protected onChanged(updated: BookRequest): void {
    this.request.set(updated);
  }

  private eventLabel(request: BookRequest, event: RequestEvent): string {
    switch (event.status) {
      case 'pendent':
        return request.role === 'lector' ? 'Sol·licitud enviada' : 'Sol·licitud rebuda';
      case 'acceptada':
        return "Acceptada: l'exemplar queda reservat";
      case 'rebutjada':
        // Automàtica: s'ha acceptat una altra sol·licitud, o el propietari o l'administració han retirat l'exemplar
        return event.is_automatic ? "Rebutjada automàticament: l'exemplar ja no està disponible" : 'Rebutjada';
      case 'cancellada':
        // L'única cancel·lació automàtica és la de l'administració en retirar un exemplar reservat
        return event.is_automatic ? "Cancel·lada automàticament: l'administració ha retirat l'exemplar" : 'Cancel·lada';
      case 'en_prestec':
        return 'Entregat: comença el préstec';
      case 'finalitzada':
        return request.mode === 'prestec' ? 'Retornat: préstec finalitzat' : 'Entregat: donació completada';
    }
  }
}
