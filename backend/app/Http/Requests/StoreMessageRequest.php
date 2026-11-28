<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /api/requests/{bookRequest}/messages – enviar un missatge al xat de la sol·licitud.
 * Si la conversa està tancada (sol·licitud finalitzada, rebutjada o cancel·lada) ho decideix
 * el controlador (409); aquí només es valida el text.
 */
class StoreMessageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Espais al principi i al final fora: un missatge només d'espais és buit.
     */
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('body'))) {
            $this->merge(['body' => trim($this->input('body'))]);
        }
    }

    public function rules(): array
    {
        return [
            'body' => ['required', 'string', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'body.required' => 'Escriu un missatge.',
            'body.max' => 'El missatge pot tenir com a màxim 1.000 caràcters.',
        ];
    }
}
