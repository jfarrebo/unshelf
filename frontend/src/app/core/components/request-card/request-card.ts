import { DatePipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  BookRequest,
  REQUEST_STATUS_LABELS,
  otherPerson,
  requestStatusTone,
  requestTerms,
} from '../../models/book-request';
import { initials } from '../../models/labels';
import { RequestActions } from '../request-actions/request-actions';

/**
 * Targeta d'una sol·licitud a «Les meves sol·licituds» (Figma «Sol·licituds · Enviades / Rebudes»).
 * - Enviada (lector): llibre, «Exemplar de…», estat, data i «Veure la sol·licitud» + cancel·lar.
 * - Rebuda (propietari): llibre, qui la fa (avatar), estat, data, el seu missatge de presentació
 *   i les accions (acceptar, rebutjar, entregar…).
 * Les accions són les de RequestActions, amb el diàleg de confirmació.
 */
@Component({
  selector: 'app-request-card',
  imports: [RouterLink, DatePipe, RequestActions],
  templateUrl: './request-card.html',
  styleUrl: './request-card.scss',
})
export class RequestCard {
  readonly request = input.required<BookRequest>();
  readonly changed = output<BookRequest>();
  readonly succeeded = output<string>();

  protected readonly isOwner = computed(() => this.request().role === 'propietari');
  protected readonly other = computed(() => otherPerson(this.request()));
  protected readonly otherInitials = computed(() => initials(this.other()?.name ?? ''));
  protected readonly title = computed(() => this.request().copy?.book?.title ?? 'Llibre');
  protected readonly statusLabel = computed(() => REQUEST_STATUS_LABELS[this.request().status]);
  protected readonly statusTone = computed(() => requestStatusTone(this.request().status));
  protected readonly terms = computed(() => requestTerms(this.request()));
  /** El missatge de presentació només té sentit mentre el propietari decideix. */
  protected readonly showMessage = computed(
    () => this.isOwner() && this.request().status === 'pendent' && !!this.request().message,
  );
}
