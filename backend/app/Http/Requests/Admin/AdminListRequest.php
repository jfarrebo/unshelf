<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Base de les llistes de l'administració (usuaris, llibres, exemplars):
 * cerca (?q=), filtre (?filtre=) i pàgina. Cada llista diu quins filtres accepta.
 */
abstract class AdminListRequest extends FormRequest
{
    /** Valors vàlids del paràmetre «filtre» d'aquesta llista. */
    abstract protected function filters(): array;

    public function authorize(): bool
    {
        return true;   // ja passa pel middleware admin
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('q'))) {
            $this->merge(['q' => trim($this->input('q'))]);
        }
    }

    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'filtre' => ['nullable', 'string', Rule::in($this->filters())],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function messages(): array
    {
        return [
            'q.max' => 'La cerca pot tenir com a màxim 100 caràcters.',
            'filtre.in' => 'El filtre no és vàlid.',
            'page.integer' => 'La pàgina ha de ser un número.',
            'page.min' => 'La pàgina ha de ser 1 o més.',
        ];
    }
}
