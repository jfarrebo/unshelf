import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { RequestStatus } from '../models/book';
import { BookRequest, RequestAction, RequestList, RequestTab } from '../models/book-request';

/** Dades per sol·licitar un exemplar (POST /api/requests). */
export interface NewRequestData {
  id_copy: number;
  loan_weeks: number | null; // només en préstec
  message: string | null; // primer missatge al propietari (opcional)
}

/**
 * Sol·licituds: crear-les, consultar-les i fer-les avançar d'estat.
 * L'API comprova qui pot fer cada acció (403) i si l'estat ho permet (409).
 */
@Injectable({ providedIn: 'root' })
export class RequestService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  create(data: NewRequestData): Observable<BookRequest> {
    return this.http
      .post<{ data: BookRequest }>(`${this.api}/requests`, data)
      .pipe(map((response) => response.data));
  }

  /** GET /api/requests?type=…&status[]=…&page=…: enviades o rebudes, filtrades per estat. */
  list(type: RequestTab, statuses: RequestStatus[], page = 1): Observable<RequestList> {
    let params = new HttpParams().set('type', type).set('page', page);
    for (const status of statuses) {
      params = params.append('status[]', status);
    }
    return this.http.get<RequestList>(`${this.api}/requests`, { params });
  }

  get(id: number): Observable<BookRequest> {
    return this.http.get<{ data: BookRequest }>(`${this.api}/requests/${id}`).pipe(map((response) => response.data));
  }

  /** Acceptar, rebutjar, entregar, retornar o cancel·lar. En rebutjar i cancel·lar, missatge opcional al xat. */
  act(id: number, action: RequestAction, message?: string): Observable<BookRequest> {
    const body = message?.trim() ? { message: message.trim() } : {};
    return this.http
      .post<{ data: BookRequest }>(`${this.api}/requests/${id}/${action}`, body)
      .pipe(map((response) => response.data));
  }
}
