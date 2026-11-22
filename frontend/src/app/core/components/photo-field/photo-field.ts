import { Component, computed, effect, input, model, signal } from '@angular/core';

/** El mateix límit que valida l'API (UploadCopyPhotoRequest): JPG o PNG de fins a 10 MB. */
const ACCEPTED_TYPES = ['image/jpeg', 'image/png'];
const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Camp de foto (Figma «Foto del llibre»): l'<input type="file"> real queda amagat
 * visualment i l'etiqueta fa de botó, de manera que funciona amb teclat i lector de pantalla.
 * Mostra una vista prèvia de la foto triada (o de l'actual, en editar).
 * El fitxer es valida aquí (tipus i mida) abans d'enviar-lo; la pujada la fa la pàgina.
 */
@Component({
  selector: 'app-photo-field',
  templateUrl: './photo-field.html',
  styleUrl: './photo-field.scss',
})
export class PhotoField {
  /** Fitxer triat (enllaç bidireccional amb la pàgina: [(file)]). */
  readonly file = model<File | null>(null);
  readonly label = input('Foto del llibre');
  readonly required = input(false);
  /** Foto que ja té l'exemplar (pàgina d'edició). */
  readonly currentUrl = input<string | null>(null);
  /** La pàgina l'activa en enviar el formulari, per mostrar l'error de camp obligatori. */
  readonly submitted = input(false);

  protected readonly typeError = signal<string | null>(null);
  protected readonly previewUrl = signal<string | null>(null);

  protected readonly error = computed(() => {
    if (this.typeError()) {
      return this.typeError();
    }
    return this.submitted() && this.required() && !this.file() ? 'Afegeix una foto del llibre.' : null;
  });

  protected readonly shownUrl = computed(() => this.previewUrl() ?? this.currentUrl());

  constructor() {
    // URL temporal per a la vista prèvia; s'allibera quan canvia el fitxer o es destrueix el component
    effect((onCleanup) => {
      const file = this.file();
      if (!file) {
        this.previewUrl.set(null);
        return;
      }
      const url = URL.createObjectURL(file);
      this.previewUrl.set(url);
      onCleanup(() => URL.revokeObjectURL(url));
    });
  }

  protected onSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = ''; // permet tornar a triar el mateix fitxer

    if (!file) {
      return;
    }
    if (!ACCEPTED_TYPES.includes(file.type)) {
      this.typeError.set('La foto ha de ser JPG o PNG.');
      return;
    }
    if (file.size > MAX_BYTES) {
      this.typeError.set('La foto pot ocupar com a màxim 10 MB.');
      return;
    }
    this.typeError.set(null);
    this.file.set(file);
  }
}
