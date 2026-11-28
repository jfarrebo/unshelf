import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ChatMessage } from '../models/message';

/**
 * Xat d'una sol·licitud: llegir la conversa, enviar-hi missatges i marcar-los com a llegits.
 * Només hi poden accedir el lector i el propietari (403); si la sol·licitud està tancada, no s'hi pot escriure (409).
 */
@Injectable({ providedIn: 'root' })
export class MessageService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  list(requestId: number): Observable<ChatMessage[]> {
    return this.http
      .get<{ data: ChatMessage[] }>(`${this.api}/requests/${requestId}/messages`)
      .pipe(map((response) => response.data));
  }

  send(requestId: number, body: string): Observable<ChatMessage> {
    return this.http
      .post<{ data: ChatMessage }>(`${this.api}/requests/${requestId}/messages`, { body })
      .pipe(map((response) => response.data));
  }

  /** Marca com a llegits els missatges de l'altra persona. */
  markRead(requestId: number): Observable<void> {
    return this.http.post<void>(`${this.api}/requests/${requestId}/messages/read`, {});
  }
}
