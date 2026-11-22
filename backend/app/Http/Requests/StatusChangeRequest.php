<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Rebutjar o cancel·lar una sol·licitud: missatge opcional per explicar-ne el motiu.
 * No és un camp de la sol·licitud: es desa com un missatge del xat, perquè l'altra persona
 * sàpiga per què i quedi a la conversa (sense migració; el motiu estructurat és de segona iteració).
 */
class StatusChangeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'message' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'message.max' => 'El missatge pot tenir com a màxim 1.000 caràcters.',
        ];
    }
}
