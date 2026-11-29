<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

/**
 * PATCH /api/admin/books/{book}/featured: destacar el llibre a la pàgina d'inici o treure'l.
 */
class FeatureBookRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;   // ja passa pel middleware admin
    }

    public function rules(): array
    {
        return [
            'is_featured' => ['required', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'is_featured.required' => 'Indica si el llibre és destacat.',
            'is_featured.boolean' => 'Indica si el llibre és destacat.',
        ];
    }
}
