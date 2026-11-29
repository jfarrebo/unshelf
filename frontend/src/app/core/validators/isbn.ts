import { AbstractControl, ValidationErrors } from '@angular/forms';

/** ISBN-10 o ISBN-13, sense guions ni espais (com el normalitza l'API). */
export function normalizeIsbn(value: string): string {
  return value.replace(/[^0-9Xx]/g, '').toUpperCase();
}

/** Buit o un ISBN vàlid de 10 o 13 caràcters (publicar i editar la fitxa). */
export function isbnValidator(control: AbstractControl<string>): ValidationErrors | null {
  const isbn = normalizeIsbn(control.value ?? '');
  return isbn === '' || /^(\d{9}[\dX]|\d{13})$/.test(isbn) ? null : { isbn: true };
}
