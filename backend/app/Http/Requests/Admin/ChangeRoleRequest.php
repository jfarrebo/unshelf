<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Canviar el rol d'un usuari (F7.02): usuari ↔ administrador.
 * Les regles que depenen de l'estat (el propi compte, comptes bloquejats) les comprova el controlador (409).
 */
class ChangeRoleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;   // ja passa pel middleware admin
    }

    public function rules(): array
    {
        return [
            'role' => ['required', Rule::in(['user', 'admin'])],
        ];
    }

    public function messages(): array
    {
        return [
            'role.required' => 'Indica el rol.',
            'role.in' => 'El rol ha de ser «user» o «admin».',
        ];
    }
}
