import { Component, ElementRef, Injector, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';

let nextId = 0;

/**
 * Diàleg per a les accions de moderació que demanen un motiu (bloquejar un usuari, retirar un exemplar).
 * <dialog> natiu amb l'estil de full inferior (.sheet): showModal() bloqueja la resta de la pàgina,
 * Escape el tanca i el focus queda a dins.
 *
 * El text que explica què passarà s'hi posa com a contingut (<ng-content>).
 * El component només valida el motiu; la crida a l'API la fa la pàgina, que en rep el motiu
 * amb (confirmed) i li torna els errors amb showFieldError() o showError().
 */
@Component({
  selector: 'app-reason-dialog',
  imports: [ReactiveFormsModule],
  templateUrl: './reason-dialog.html',
})
export class ReasonDialog {
  private readonly injector = inject(Injector);

  readonly heading = input.required<string>();
  /** Text del botó de confirmar, i mentre s'envia («Bloquejant…»). */
  readonly confirmLabel = input.required<string>();
  readonly busyLabel = input.required<string>();
  readonly saving = input(false);

  /** El motiu, ja sense espais als extrems. */
  readonly confirmed = output<string>();

  /** Identificadors únics per a les etiquetes i els errors. */
  protected readonly id = `reason-dialog-${nextId++}`;

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly field = viewChild.required<ElementRef<HTMLTextAreaElement>>('field');

  protected readonly reason = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(255)],
  });
  /** Error del camp que retorna l'API (422). */
  protected readonly fieldError = signal<string | null>(null);
  /** Error general (p. ex. 409: l'acció ja no és possible). */
  protected readonly error = signal<string | null>(null);

  open(): void {
    this.reason.reset();
    this.fieldError.set(null);
    this.error.set(null);
    this.dialog().nativeElement.showModal();
  }

  close(): void {
    this.dialog().nativeElement.close();
  }

  showFieldError(message: string): void {
    this.fieldError.set(message);
    this.focusField();
  }

  showError(message: string): void {
    this.error.set(message);
  }

  protected showReasonError(): boolean {
    return (this.reason.invalid && this.reason.touched) || !!this.fieldError();
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (this.saving()) {
      return;
    }
    this.fieldError.set(null);
    this.error.set(null);
    this.reason.markAsTouched();
    const reason = this.reason.value.trim();
    if (this.reason.invalid || !reason) {
      this.reason.setErrors({ required: true }); // només espais
      this.focusField();
      return;
    }
    this.confirmed.emit(reason);
  }

  private focusField(): void {
    afterNextRender(() => this.field().nativeElement.focus(), { injector: this.injector });
  }
}
