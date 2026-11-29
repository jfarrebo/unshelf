<?php

namespace App\Http\Requests\Admin;

/**
 * GET /api/admin/books: llista de llibres de l'administració.
 */
class ListBooksRequest extends AdminListRequest
{
    protected function filters(): array
    {
        return ['destacats'];
    }
}
