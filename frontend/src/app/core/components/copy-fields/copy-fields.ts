import { Component, input } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Copy, CopyCondition, CopyMode } from '../../models/book';
import { CONDITION_LABELS, MODE_LABELS } from '../../models/labels';
import { CopyData } from '../../services/copy.service';

export type CopyForm = FormGroup<{
  mode: FormControl<CopyMode | null>;
  max_loan_weeks: FormControl<number | null>;
  condition: FormControl<CopyCondition | null>;
  notes: FormControl<string>;
}>;

type CopyField = 'mode' | 'max_loan_weeks' | 'condition' | 'notes';

/** Durades de préstec que accepta l'API (2, 4 o 8 setmanes). */
const LOAN_WEEKS = [2, 4, 8];

/**
 * Crea el formulari de l'exemplar. La durada màxima només té sentit en préstec:
 * en una donació el camp es desactiva (desapareix i no es valida).
 */
export function createCopyForm(): CopyForm {
  const form: CopyForm = new FormGroup({
    mode: new FormControl<CopyMode | null>(null, Validators.required),
    max_loan_weeks: new FormControl<number | null>(null, Validators.required),
    condition: new FormControl<CopyCondition | null>(null, Validators.required),
    notes: new FormControl('', { nonNullable: true, validators: Validators.maxLength(1000) }),
  });

  form.controls.mode.valueChanges.subscribe((mode) => {
    const weeks = form.controls.max_loan_weeks;
    if (mode === 'donacio') {
      weeks.disable({ emitEvent: false });
    } else {
      weeks.enable({ emitEvent: false });
    }
  });

  return form;
}

/** Omple el formulari amb un exemplar existent (pàgina d'edició). */
export function patchCopyForm(form: CopyForm, copy: Copy): void {
  form.patchValue({
    mode: copy.mode,
    max_loan_weeks: copy.max_loan_weeks,
    condition: copy.condition,
    notes: copy.notes ?? '',
  });
}

/** Dades per a l'API a partir d'un formulari vàlid. */
export function copyDataFrom(form: CopyForm): CopyData {
  const value = form.getRawValue();
  return {
    mode: value.mode!,
    condition: value.condition!,
    max_loan_weeks: value.mode === 'prestec' ? value.max_loan_weeks : null,
    notes: value.notes.trim() || null,
  };
}

/**
 * Camps de l'exemplar (Figma «El teu exemplar»), compartits per publicar i editar:
 * com es comparteix (préstec o donació), durada màxima, estat i notes.
 * El formulari el crea la pàgina; aquest component només el pinta.
 */
@Component({
  selector: 'app-copy-fields',
  imports: [ReactiveFormsModule],
  templateUrl: './copy-fields.html',
})
export class CopyFields {
  readonly form = input.required<CopyForm>();
  /** Errors de validació de l'API (422), per camp. */
  readonly serverErrors = input<Record<string, string[]>>({});

  protected readonly modeOptions = Object.entries(MODE_LABELS) as [CopyMode, string][];
  protected readonly conditionOptions = Object.entries(CONDITION_LABELS) as [CopyCondition, string][];
  protected readonly loanWeeks = LOAN_WEEKS;

  protected showError(field: CopyField): boolean {
    const control = this.form().controls[field];
    return (control.invalid && control.touched) || !!this.serverErrors()[field];
  }

  protected serverError(field: CopyField): string | null {
    return this.serverErrors()[field]?.[0] ?? null;
  }
}
