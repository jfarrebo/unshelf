import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  BookRequest,
  RequestAction,
  availableActions,
  firstName,
  otherPerson,
} from '../../models/book-request';
import { RequestService } from '../../services/request.service';

/** Com es mostra cada acció: el botó i el diàleg que explica què passarà. */
interface ActionConfig {
  button: string;
  buttonClass: string;
  title: string;
  confirm: string;
  confirmClass: string;
  /** Rebutjar i cancel·lar admeten un missatge opcional (es desa al xat). */
  withMessage: boolean;
  success: string;
}

/**
 * Botons d'acció d'una sol·licitud segons el paper i l'estat (Figma: «Accepta la sol·licitud»,
 * «Rebutja la sol·licitud», «Cancel·la la sol·licitud»…), compartits per la llista i la fitxa.
 *
 * Cada acció obre un diàleg (<dialog> natiu) que explica com quedaran la sol·licitud i
 * l'exemplar abans de confirmar-la: cap canvi d'estat es fa amb un sol clic.
 * En acabar, emet la sol·licitud actualitzada i anuncia el resultat (role="status").
 */
@Component({
  selector: 'app-request-actions',
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './request-actions.html',
})
export class RequestActions {
  private readonly requests = inject(RequestService);

  readonly request = input.required<BookRequest>();
  readonly changed = output<BookRequest>();
  /** Text de confirmació de l'acció feta (la llista l'anuncia ella mateixa, perquè la targeta canvia de secció). */
  readonly succeeded = output<string>();
  /** Si el component anuncia el resultat (fitxa) o ho fa la pàgina (llista). */
  readonly showStatus = input(true);
  /** Context per als lectors de pantalla quan hi ha diversos botons iguals (p. ex. «de La plaça del Diamant»). */
  readonly context = input('');

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly actions = computed(() => availableActions(this.request()));
  protected readonly current = signal<RequestAction | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);
  protected readonly message = new FormControl('', { nonNullable: true, validators: Validators.maxLength(1000) });

  /** Nom de l'altra persona, per als textos («L'Arnau rebrà…»). */
  protected readonly other = computed(() => firstName(otherPerson(this.request())));

  /** Data de retorn si s'entrega avui (per explicar-la abans de confirmar l'entrega). */
  protected readonly dueIfDeliveredToday = computed(() => {
    const weeks = this.request().loan_weeks ?? 0;
    const date = new Date();
    date.setDate(date.getDate() + weeks * 7);
    return date;
  });

  protected readonly configs = computed<Record<RequestAction, ActionConfig>>(() => {
    const isLoan = this.request().mode === 'prestec';
    return {
      accept: {
        button: 'Accepta la sol·licitud',
        buttonClass: 'btn--primary',
        title: 'Vols acceptar la sol·licitud?',
        confirm: 'Sí, accepta-la',
        confirmClass: 'btn--primary',
        withMessage: false,
        success: "Has acceptat la sol·licitud. L'exemplar ara està reservat.",
      },
      reject: {
        button: 'Rebutja la sol·licitud',
        buttonClass: 'btn--tertiary',
        title: 'Vols rebutjar la sol·licitud?',
        confirm: 'Sí, rebutja-la',
        confirmClass: 'btn--destructive',
        withMessage: true,
        success: 'Has rebutjat la sol·licitud.',
      },
      deliver: {
        button: isLoan ? 'Marca com a entregat' : 'Marca com a donat',
        buttonClass: 'btn--primary',
        title: isLoan ? "Ja l'has entregat?" : "Ja l'has donat?",
        confirm: "Sí, l'he entregat",
        confirmClass: 'btn--primary',
        withMessage: false,
        success: isLoan ? 'El préstec ha començat.' : "Has donat l'exemplar. Gràcies per compartir!",
      },
      return: {
        button: 'Confirma el retorn',
        buttonClass: 'btn--primary',
        title: 'Has recuperat el llibre?',
        confirm: "Sí, l'he recuperat",
        confirmClass: 'btn--primary',
        withMessage: false,
        success: "Préstec finalitzat. L'exemplar torna a estar disponible.",
      },
      cancel: {
        button: 'Cancel·la la sol·licitud',
        buttonClass: 'btn--tertiary',
        title: 'Vols cancel·lar la sol·licitud?',
        confirm: 'Sí, cancel·la-la',
        confirmClass: 'btn--destructive',
        withMessage: true,
        success: 'Has cancel·lat la sol·licitud.',
      },
    };
  });

  protected readonly currentConfig = computed(() => {
    const action = this.current();
    return action ? this.configs()[action] : null;
  });

  protected open(action: RequestAction): void {
    this.current.set(action);
    this.error.set(null);
    this.message.reset();
    this.dialog().nativeElement.showModal();
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }

  protected confirm(): void {
    const action = this.current();
    const config = this.currentConfig();
    if (!action || !config || this.busy() || this.message.invalid) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);

    this.requests
      .act(this.request().id_book_request, action, config.withMessage ? this.message.value : undefined)
      .subscribe({
        next: (updated) => {
          this.busy.set(false);
          this.close();
          this.success.set(config.success);
          this.succeeded.emit(config.success);
          this.changed.emit(updated);
        },
        error: (e: HttpErrorResponse) => {
          this.busy.set(false);
          // 409: l'estat ha canviat mentrestant (p. ex. l'altra persona ja l'ha cancel·lada)
          this.error.set(
            e.status === 409 || e.status === 403 || e.status === 422
              ? (e.error?.message ?? "No s'ha pogut fer l'acció.")
              : "No s'ha pogut fer l'acció. Torna-ho a provar més tard.",
          );
        },
      });
  }
}
