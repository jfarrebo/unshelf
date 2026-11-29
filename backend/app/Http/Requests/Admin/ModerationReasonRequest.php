<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Bloquejar un usuari o retirar un exemplar: cal indicar-ne el motiu.
 * Es desa amb la data i el veuen l'administració i, en el cas dels exemplars, el propietari.
 */
class ModerationReasonRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;   // ja passa pel middleware admin
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('reason'))) {
            $this->merge(['reason' => trim($this->input('reason'))]);
        }
    }

    public function rules(): array
    {
        return [
            'reason' => ['required', 'string', 'max:255'],
        ];
    }

    public function messages(): array
    {
        return [
            'reason.required' => 'Escriu el motiu.',
            'reason.max' => 'El motiu pot tenir com a màxim 255 caràcters.',
        ];
    }
}
