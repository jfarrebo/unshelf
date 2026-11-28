import { DOCUMENT, DatePipe, formatDate } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, LOCALE_ID, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  EMPTY,
  Subject,
  catchError,
  distinctUntilChanged,
  exhaustMap,
  fromEvent,
  map,
  merge,
  startWith,
  switchMap,
  timer,
} from 'rxjs';
import { ChatMessage } from '../../../core/models/message';
import { MessageService } from '../../../core/services/message.service';

/** Cada quant es miren si hi ha missatges nous (el temps real és de segona iteració). */
const POLL_MS = 15_000;

interface DayGroup {
  key: string;
  label: string;
  messages: ChatMessage[];
}

/**
 * Xat d'una sol·licitud (Figma «Xat · Arnau Costa»), dins de la pàgina de la sol·licitud.
 *
 * - Bombolles agrupades per dia: les de l'altra persona a l'esquerra i les pròpies a la dreta,
 *   amb l'hora i «Llegit».
 * - Missatges nous: es consulta l'API cada 15 s, només mentre la pestanya és visible
 *   (visibilitychange), i es deixa de fer en sortir de la pàgina (takeUntilDestroyed).
 * - En rebre'n de l'altra persona, es marquen com a llegits i s'anuncien al lector de pantalla
 *   sense moure el focus.
 * - Si la sol·licitud està tancada, la conversa és només de lectura.
 */
@Component({
  selector: 'app-chat',
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './chat.html',
  styleUrl: './chat.scss',
})
export class Chat {
  private readonly service = inject(MessageService);
  private readonly document = inject(DOCUMENT);
  private readonly locale = inject(LOCALE_ID);

  readonly requestId = input.required<number>();
  /** Nom de l'altra persona («Arnau»), per als textos i els lectors de pantalla. */
  readonly otherName = input.required<string>();
  /** Si s'hi pot escriure (sol·licitud pendent, acceptada o en préstec). */
  readonly open = input.required<boolean>();

  protected readonly messages = signal<ChatMessage[]>([]);
  protected readonly loaded = signal(false);
  protected readonly loadError = signal(false);
  protected readonly announcement = signal('');

  protected readonly draft = new FormControl('', { nonNullable: true, validators: Validators.maxLength(1000) });
  protected readonly sending = signal(false);
  protected readonly sendError = signal<string | null>(null);

  private readonly refresh$ = new Subject<void>();
  private known = new Set<number>();

  /** Missatges agrupats per dia, amb una etiqueta com la de Figma («Avui, 1 de novembre de 2026»). */
  protected readonly groups = computed<DayGroup[]>(() => {
    const groups: DayGroup[] = [];
    for (const message of this.messages()) {
      const date = new Date(message.created_at);
      const key = date.toDateString();
      const last = groups.at(-1);
      if (last?.key === key) {
        last.messages.push(message);
      } else {
        groups.push({ key, label: this.dayLabel(date), messages: [message] });
      }
    }
    return groups;
  });

  constructor() {
    const visible$ = fromEvent(this.document, 'visibilitychange').pipe(
      startWith(null),
      map(() => this.document.visibilityState === 'visible'),
      distinctUntilChanged(),
    );
    const ticks$ = visible$.pipe(switchMap((visible) => (visible ? timer(0, POLL_MS) : EMPTY)));

    merge(ticks$, this.refresh$)
      .pipe(
        // Si una consulta encara no ha acabat, la següent s'ignora (no s'acumulen peticions)
        exhaustMap(() =>
          this.service.list(this.requestId()).pipe(
            catchError(() => {
              this.loadError.set(!this.loaded());
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((messages) => this.receive(messages));
  }

  protected retry(): void {
    this.loadError.set(false);
    this.refresh$.next();
  }

  protected send(event: Event): void {
    event.preventDefault();
    const body = this.draft.value.trim();
    if (this.sending()) {
      return;
    }
    if (!body) {
      this.sendError.set('Escriu un missatge.');
      return;
    }
    if (this.draft.invalid) {
      this.sendError.set('El missatge pot tenir com a màxim 1.000 caràcters.');
      return;
    }

    this.sending.set(true);
    this.sendError.set(null);
    this.service.send(this.requestId(), body).subscribe({
      next: (message) => {
        this.known.add(message.id_message);
        this.messages.update((list) => [...list, message]);
        this.draft.reset();
        this.sending.set(false);
        // El focus es queda al camp de text per continuar escrivint
      },
      error: (e: HttpErrorResponse) => {
        this.sending.set(false);
        this.sendError.set(
          [409, 422, 429].includes(e.status)
            ? (e.error?.message ?? "No s'ha pogut enviar el missatge.")
            : "No s'ha pogut enviar el missatge. Torna-ho a provar.",
        );
      },
    });
  }

  /** Ctrl+Retorn (o Cmd+Retorn) envia; Retorn sol fa un salt de línia. */
  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      this.send(event);
    }
  }

  private receive(messages: ChatMessage[]): void {
    const incoming = messages.filter((m) => !m.is_mine && !this.known.has(m.id_message));
    if (this.loaded() && incoming.length) {
      const last = incoming.at(-1)!;
      this.announcement.set(
        incoming.length === 1
          ? `Missatge nou de ${this.otherName()}: ${last.body}`
          : `${incoming.length} missatges nous de ${this.otherName()}.`,
      );
    }

    this.known = new Set(messages.map((m) => m.id_message));
    this.messages.set(messages);
    this.loaded.set(true);
    this.loadError.set(false);

    // L'usuari té la conversa davant: els missatges de l'altra persona queden llegits
    if (messages.some((m) => !m.is_mine && !m.read_at)) {
      this.service.markRead(this.requestId()).subscribe({ error: () => undefined });
    }
  }

  private dayLabel(date: Date): string {
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    const long = formatDate(date, 'longDate', this.locale);

    if (date.toDateString() === today.toDateString()) {
      return `Avui, ${long}`;
    }
    if (date.toDateString() === yesterday.toDateString()) {
      return `Ahir, ${long}`;
    }
    const full = formatDate(date, 'fullDate', this.locale);
    return full.charAt(0).toUpperCase() + full.slice(1);
  }
}
