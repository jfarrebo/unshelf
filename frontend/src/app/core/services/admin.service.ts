import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AdminSummary, AdminUser, AdminUserList, UserFilter } from '../models/admin';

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

  /** GET /api/admin/users?q=…&filtre=…&page=…: els paràmetres buits no s'envien. */
  users(q: string, filtre: UserFilter, page: number): Observable<AdminUserList> {
    let params = new HttpParams().set('page', page);
    if (q) {
      params = params.set('q', q);
    }
    if (filtre) {
      params = params.set('filtre', filtre);
    }
    return this.http.get<AdminUserList>(`${this.api}/users`, { params });
  }

  /** Bloquejar amb un motiu: l'API tanca totes les sessions de l'usuari. */
  blockUser(id: number, reason: string): Observable<AdminUser> {
    return this.http
      .post<{ data: AdminUser }>(`${this.api}/users/${id}/block`, { reason })
      .pipe(map((response) => response.data));
  }

  unblockUser(id: number): Observable<AdminUser> {
    return this.http
      .post<{ data: AdminUser }>(`${this.api}/users/${id}/unblock`, {})
      .pipe(map((response) => response.data));
  }
}
