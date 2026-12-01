<?php

namespace App\Http\Requests;

use App\Models\Copy;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * POST /api/requests – sol·licitar un exemplar (Figma «Sol·licituds · Sol·licita un exemplar»).
 *
 * - id_copy: exemplar que existeix i no s'ha eliminat.
 * - loan_weeks: en préstec, obligatori i com a màxim el que permet el propietari (max_loan_weeks);
 *   en donació, buit.
 * - message: primer missatge al propietari (obre el xat de la sol·licitud).
 *
 * Que l'exemplar sigui d'una altra persona (403) i estigui disponible (409) ho comproven
 * la policy i el controlador, no la validació.
 */
class StoreBookRequestRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'id_copy' => ['required', 'integer', Rule::exists('copies', 'id_copy')->whereNull('deleted_at')],
            'loan_weeks' => ['nullable', 'integer', Rule::in([2, 4, 8])],
            'message' => ['nullable', 'string', 'max:1000'], // opcional: també es pot escriure després pel xat
        ];
    }

    /**
     * Regles que depenen de l'exemplar: la durada segons la modalitat i el màxim del propietari.
     */
    public function after(): array
    {
        return [
            function (Validator $validator) {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $copy = Copy::find($this->integer('id_copy'));
                $weeks = $this->input('loan_weeks');

                if ($copy->mode === 'donacio' && $weeks !== null) {
                    $validator->errors()->add('loan_weeks', 'Les donacions no tenen durada de préstec.');
                } elseif ($copy->mode === 'prestec' && $weeks === null) {
                    $validator->errors()->add('loan_weeks', 'Tria la durada del préstec.');
                } elseif ($copy->mode === 'prestec' && (int) $weeks > $copy->max_loan_weeks) {
                    $validator->errors()->add(
                        'loan_weeks',
                        "El propietari el deixa com a màxim {$copy->max_loan_weeks} setmanes.",
                    );
                }
            },
        ];
    }

    public function messages(): array
    {
        return [
            'id_copy.required' => 'Indica quin exemplar vols sol·licitar.',
            'id_copy.exists' => 'Aquest exemplar no existeix.',
            'loan_weeks.in' => 'La durada ha de ser de 2, 4 o 8 setmanes.',
            'message.required' => 'Escriu un missatge per presentar-te.',
            'message.max' => 'El missatge pot tenir com a màxim 1.000 caràcters.',
        ];
    }
}
