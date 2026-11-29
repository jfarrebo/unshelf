<?php

namespace App\Http\Requests\Admin;

use App\Models\Book;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * PUT /api/admin/books/{book}: corregir la fitxa compartida d'un llibre
 * (Figma «Administració · Edita la fitxa»). Les mateixes regles que en publicar un llibre nou,
 * més el destacat. L'ISBN ha de ser únic: no hi pot haver dues fitxes amb el mateix.
 */
class UpdateBookRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;   // ja passa pel middleware admin
    }

    protected function prepareForValidation(): void
    {
        $data = [];
        foreach (['title', 'author', 'synopsis'] as $field) {
            if (is_string($this->input($field))) {
                $data[$field] = trim($this->input($field)) ?: null;
            }
        }
        // Com en publicar: l'ISBN es desa només amb dígits i X
        if ($this->has('isbn')) {
            $data['isbn'] = Book::normalizeIsbn($this->input('isbn'));
        }
        $this->merge($data);
    }

    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'author' => ['required', 'string', 'max:255'],
            'isbn' => [
                'nullable', 'string', 'regex:/^(\d{9}[\dX]|\d{13})$/',
                Rule::unique('books', 'isbn')->ignore($this->route('book')->id_book, 'id_book'),
            ],
            'id_genre' => ['required', 'integer', 'exists:genres,id_genre'],
            'language' => ['required', Rule::in(['catala', 'castella', 'angles', 'frances'])],
            'synopsis' => ['nullable', 'string', 'max:2000'],
            'is_featured' => ['required', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'title.required' => 'Introdueix el títol.',
            'title.max' => 'El títol pot tenir com a màxim 255 caràcters.',
            'author.required' => "Introdueix l'autor o autora.",
            'author.max' => "L'autor pot tenir com a màxim 255 caràcters.",
            'isbn.regex' => "L'ISBN ha de tenir 10 o 13 caràcters (dígits i, al final, X).",
            'isbn.unique' => 'Ja hi ha una altra fitxa amb aquest ISBN.',
            'id_genre.required' => 'Tria el gènere del llibre.',
            'id_genre.exists' => 'El gènere triat no existeix.',
            'language.required' => "Tria l'idioma del llibre.",
            'language.in' => "L'idioma triat no és vàlid.",
            'synopsis.max' => 'La sinopsi pot tenir com a màxim 2.000 caràcters.',
            'is_featured.required' => 'Indica si el llibre és destacat.',
            'is_featured.boolean' => 'Indica si el llibre és destacat.',
        ];
    }
}
