<?php

namespace App\Http\Requests;

use App\Models\BookRequest;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * GET /api/requests – filtres de la llista de sol·licituds de l'usuari:
 * - type: «enviades» (les que he fet com a lector) o «rebudes» (sobre els meus exemplars); sense, totes.
 * - status[]: només les d'aquests estats (p. ex. les pendents).
 */
class ListBookRequestsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'type' => ['nullable', Rule::in(['enviades', 'rebudes'])],
            'status' => ['nullable', 'array'],
            'status.*' => [Rule::in(BookRequest::STATUSES)],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function messages(): array
    {
        return [
            'type.in' => 'El tipus ha de ser «enviades» o «rebudes».',
            'status.*.in' => "L'estat no és vàlid.",
            'page.min' => 'La pàgina ha de ser 1 o més.',
        ];
    }
}
