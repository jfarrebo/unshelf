import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { UserRole } from '../models/user';
import {
  AdminBookList,
  AdminCopyList,
  AdminSummary,
  AdminUser,
  AdminUserList,
  BookData,
  BookFilter,
  CopyFilter,
  UserFilter,
} from '../models/admin';
import { Book, Copy } from '../models/book';

/**
 * Administració (rutes /api/admin/…). L'API comprova el rol a cada petició (middleware admin):
 * el guard de la ruta només evita mostrar pàgines que no es podrien fer servir.
 */
@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/admin`;

  summary(): Observable<AdminSummary> {
    return this.http.get<{ data: AdminSummary }>(`${this.api}/summary`).pipe(map((response) => response.data));
  }

  // --- Usuaris ---

  /** GET /api/admin/users?q=…&filtre=…&page=… */
  users(q: string, filtre: UserFilter, page: number): Observable<AdminUserList> {
    return this.http.get<AdminUserList>(`${this.api}/users`, { params: this.listParams(q, filtre, page) });
  }

  /** Bloquejar amb un motiu: l'API tanca totes les sessions de l'usuari. */
  blockUser(id: number, reason: string): Observable<AdminUser> {
    return this.http
      .post<{ data: AdminUser }>(`${this.api}/users/${id}/block`, { reason })
      .pipe(map((response) => response.data));
  }

  /** F7.02: fer administrador o tornar a usuari. L'API no deixa canviar el rol propi (409). */
  changeRole(id: number, role: UserRole): Observable<AdminUser> {
    return this.http
      .post<{ data: AdminUser }>(`${this.api}/users/${id}/role`, { role })
      .pipe(map((response) => response.data));
  }

  unblockUser(id: number): Observable<AdminUser> {
    return this.http
      .post<{ data: AdminUser }>(`${this.api}/users/${id}/unblock`, {})
      .pipe(map((response) => response.data));
  }

  // --- Llibres ---

  /** GET /api/admin/books?q=…&filtre=destacats&page=…: cerca per títol, autoria o ISBN. */
  books(q: string, filtre: BookFilter, page: number): Observable<AdminBookList> {
    return this.http.get<AdminBookList>(`${this.api}/books`, { params: this.listParams(q, filtre, page) });
  }

  /** La fitxa, per omplir el formulari d'edició (per id: les rutes públiques fan servir el slug). */
  book(id: number): Observable<Book> {
    return this.http.get<{ data: Book }>(`${this.api}/books/${id}`).pipe(map((response) => response.data));
  }

  updateBook(id: number, data: BookData): Observable<Book> {
    return this.http.put<{ data: Book }>(`${this.api}/books/${id}`, data).pipe(map((response) => response.data));
  }

  /** Destacar-lo a la pàgina d'inici o treure'l. */
  featureBook(id: number, isFeatured: boolean): Observable<Book> {
    return this.http
      .patch<{ data: Book }>(`${this.api}/books/${id}/featured`, { is_featured: isFeatured })
      .pipe(map((response) => response.data));
  }

  // --- Exemplars ---

  /** GET /api/admin/copies?q=…&filtre=retirats&page=…: cerca pel títol, el propietari o la referència. */
  copies(q: string, filtre: CopyFilter, page: number): Observable<AdminCopyList> {
    return this.http.get<AdminCopyList>(`${this.api}/copies`, { params: this.listParams(q, filtre, page) });
  }

  /** Retirar-lo del catàleg amb un motiu: les sol·licituds pendents i la reserva es tanquen automàticament. */
  removeCopy(id: number, reason: string): Observable<Copy> {
    return this.http
      .post<{ data: Copy }>(`${this.api}/copies/${id}/remove`, { reason })
      .pipe(map((response) => response.data));
  }

  restoreCopy(id: number): Observable<Copy> {
    return this.http
      .post<{ data: Copy }>(`${this.api}/copies/${id}/restore`, {})
      .pipe(map((response) => response.data));
  }

  /** Paràmetres de les llistes; els buits no s'envien. */
  private listParams(q: string, filtre: string, page: number): HttpParams {
    let params = new HttpParams().set('page', page);
    if (q) {
      params = params.set('q', q);
    }
    if (filtre) {
      params = params.set('filtre', filtre);
    }
    return params;
  }
}
