<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * PUT /api/me: dades del perfil (nom, correu, ciutat i codi postal).
 */
class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;   // ja passa pel middleware auth:sanctum
    }

    /** Treu els espais del principi i del final; un codi postal buit es desa com a null. */
    protected function prepareForValidation(): void
    {
        $data = [];
        foreach (['name', 'email', 'city', 'postal_code'] as $field) {
            if (is_string($this->input($field))) {
                $data[$field] = trim($this->input($field));
            }
        }
        if (($data['postal_code'] ?? null) === '') {
            $data['postal_code'] = null;
        }
        $this->merge($data);
    }

    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'email' => [
                'sometimes', 'required', 'string', 'email', 'max:255',
                Rule::unique('users', 'email')->ignore($this->user()->id_user, 'id_user'),
            ],
            'city' => ['sometimes', 'required', 'string', 'max:100'],
            'postal_code' => ['nullable', 'string', 'max:10'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Escriu el teu nom.',
            'name.max' => 'El nom no pot superar els 100 caràcters.',
            'email.required' => 'Escriu el teu correu electrònic.',
            'email.email' => 'Escriu un correu electrònic vàlid, com nom@exemple.cat.',
            'email.max' => 'El correu no pot superar els 255 caràcters.',
            'email.unique' => 'Aquest correu ja està registrat.',
            'city.required' => 'Escriu la teva ciutat.',
            'city.max' => 'La ciutat no pot superar els 100 caràcters.',
            'postal_code.max' => 'El codi postal no pot superar els 10 caràcters.',
        ];
    }
}
