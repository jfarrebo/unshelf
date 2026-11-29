<?php

namespace App\Http\Requests\Admin;

/**
 * GET /api/admin/users: llista d'usuaris de l'administració.
 */
class ListUsersRequest extends AdminListRequest
{
    protected function filters(): array
    {
        return ['actius', 'bloquejats'];
    }
}
