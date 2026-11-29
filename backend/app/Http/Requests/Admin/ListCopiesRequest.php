<?php

namespace App\Http\Requests\Admin;

/**
 * GET /api/admin/copies: llista d'exemplars de l'administració.
 */
class ListCopiesRequest extends AdminListRequest
{
    protected function filters(): array
    {
        return ['retirats'];
    }
}
