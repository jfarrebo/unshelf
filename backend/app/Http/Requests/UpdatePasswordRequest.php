<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;

/**
 * PUT /api/me/password: canviar la contrasenya.
 * Cal la contrasenya actual (si algú troba la sessió oberta, no la pot canviar)
 * i la nova, repetida, amb les mateixes condicions que al registre (mínim 12 caràcters).
 */
class UpdatePasswordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;   // ja passa pel middleware auth:sanctum
    }

    public function rules(): array
    {
        return [
            'current_password' => ['required', 'string', 'current_password:sanctum'],
            'password' => ['required', 'string', 'confirmed', 'different:current_password', Password::min(12)],
        ];
    }

    public function messages(): array
    {
        return [
            'current_password.required' => 'Escriu la contrasenya actual.',
            'current_password.current_password' => 'La contrasenya actual no és correcta.',
            'password.required' => 'Escriu la contrasenya nova.',
            'password.min' => 'La contrasenya nova ha de tenir com a mínim 12 caràcters.',
            'password.confirmed' => 'Les dues contrasenyes noves no coincideixen.',
            'password.different' => "La contrasenya nova ha de ser diferent de l'actual.",
        ];
    }
}
