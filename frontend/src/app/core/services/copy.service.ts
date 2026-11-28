import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Book, Copy, CopyCondition, CopyMode, Language } from '../models/book';

/** Dades de l'exemplar que envien els formularis de publicar i editar. */
export interface CopyData {
  condition: CopyCondition;
  mode: CopyMode;
  max_loan_weeks: number | null; // només en préstec
  notes: string | null;
}

/** Llibre nou (quan no és al catàleg): es crea juntament amb l'exemplar. */
export interface NewBookData {
  title: string;
  author: string;
  isbn: string | null;
  id_genre: number;
  language: Language;
  synopsis: string | null;
}

/** POST /api/copies: un exemplar d'un llibre existent (id_book) o d'un de nou (book). */
export type PublishData = CopyData & ({ id_book: number } | { book: NewBookData });

/**
 * Exemplars de l'usuari: publicar, consultar, editar, pausar, pujar la foto i eliminar.
 * Totes les peticions necessiten sessió (l'interceptor hi afegeix el token);
 * l'API comprova que l'usuari sigui el propietari (403) i l'estat de l'exemplar (409).
 */
@Injectable({ providedIn: 'root' })
export class CopyService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** GET /api/books/lookup?isbn=: abans de publicar, comprova si el llibre ja és al catàleg. */
  lookupIsbn(isbn: string): Observable<Book[]> {
    return this.http
      .get<{ data: Book[] }>(`${this.api}/books/lookup`, { params: { isbn } })
      .pipe(map((response) => response.data));
  }

  /** GET /api/me/copies: tots els exemplars de l'usuari (amb el llibre), del més recent al més antic. */
  mine(): Observable<Copy[]> {
    return this.http.get<{ data: Copy[] }>(`${this.api}/me/copies`).pipe(map((response) => response.data));
  }

  /** GET /api/copies/{id}: un exemplar propi, amb el llibre i les sol·licituds pendents. */
  get(id: number): Observable<Copy> {
    return this.http.get<{ data: Copy }>(`${this.api}/copies/${id}`).pipe(map((response) => response.data));
  }

  create(data: PublishData): Observable<Copy> {
    return this.http.post<{ data: Copy }>(`${this.api}/copies`, data).pipe(map((response) => response.data));
  }

  update(id: number, data: CopyData): Observable<Copy> {
    return this.http.put<{ data: Copy }>(`${this.api}/copies/${id}`, data).pipe(map((response) => response.data));
  }

  /** Pausar o tornar a mostrar l'exemplar al catàleg. */
  setStatus(id: number, status: 'disponible' | 'pausat'): Observable<Copy> {
    return this.http
      .patch<{ data: Copy }>(`${this.api}/copies/${id}/status`, { status })
      .pipe(map((response) => response.data));
  }

  /** La foto va en una petició a part (multipart/form-data). */
  uploadPhoto(id: number, photo: File): Observable<Copy> {
    const body = new FormData();
    body.append('photo', photo);
    return this.http
      .post<{ data: Copy }>(`${this.api}/copies/${id}/photo`, body)
      .pipe(map((response) => response.data));
  }

  /** L'API el retira del catàleg i rebutja les sol·licituds pendents. */
  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/copies/${id}`);
  }
}
