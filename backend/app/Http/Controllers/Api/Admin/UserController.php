<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ChangeRoleRequest;
use App\Http\Requests\Admin\ListUsersRequest;
use App\Http\Requests\Admin\ModerationReasonRequest;
use App\Http\Resources\AdminUserResource;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Gestió d'usuaris (Figma «Administració · Usuaris»): cercar, bloquejar, desbloquejar i canviar el rol.
 */
class UserController extends Controller
{
    /**
     * GET /api/admin/users?q=&filtre=actius|bloquejats&page=
     * Cerca per nom o correu. Inclou els comptadors dels filtres (Tots, Actius, Bloquejats).
     */
    public function index(ListUsersRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();

        $users = User::query()
            ->withCount('copies')
            ->when($filters['q'] ?? null, fn (Builder $query, string $text) => $query->where(
                fn (Builder $q) => $q->where('name', 'like', "%{$text}%")->orWhere('email', 'like', "%{$text}%")
            ))
            ->when(($filters['filtre'] ?? null) === 'actius', fn (Builder $q) => $q->where('is_blocked', false))
            ->when(($filters['filtre'] ?? null) === 'bloquejats', fn (Builder $q) => $q->where('is_blocked', true))
            ->orderBy('name')
            ->paginate(20)
            ->withQueryString();

        return AdminUserResource::collection($users)->additional([
            'counts' => [
                'tots' => User::count(),
                'actius' => User::where('is_blocked', false)->count(),
                'bloquejats' => User::where('is_blocked', true)->count(),
            ],
        ]);
    }

    /**
     * POST /api/admin/users/{user}/block – bloquejar amb un motiu.
     * Es tanquen totes les sessions de l'usuari (s'esborren els tokens) i els seus exemplars
     * deixen de sortir al catàleg (scopeVisible ja exclou els propietaris bloquejats).
     */
    public function block(ModerationReasonRequest $request, User $user): AdminUserResource|JsonResponse
    {
        if ($user->isAdmin()) {
            return $this->conflict("No es pot bloquejar un compte d'administració.");
        }
        if ($user->is_blocked) {
            return $this->conflict('Aquest usuari ja està bloquejat.');
        }

        // Camps fora de $fillable (només els canvia l'administració): s'assignen explícitament
        $user->is_blocked = true;
        $user->blocked_at = now();
        $user->block_reason = $request->validated('reason');
        $user->save();
        $user->tokens()->delete();

        return new AdminUserResource($user->loadCount('copies'));
    }

    /**
     * POST /api/admin/users/{user}/unblock – tornar a activar el compte.
     */
    public function unblock(User $user): AdminUserResource|JsonResponse
    {
        if (! $user->is_blocked) {
            return $this->conflict('Aquest usuari no està bloquejat.');
        }

        $user->is_blocked = false;
        $user->blocked_at = null;
        $user->block_reason = null;
        $user->save();

        return new AdminUserResource($user->loadCount('copies'));
    }

    /**
     * POST /api/admin/users/{user}/role – fer administrador o tornar a usuari (F7.02).
     * - No es pot canviar el rol propi: així sempre queda almenys un administrador.
     * - Un compte bloquejat no pot ser administrador (cal desbloquejar-lo abans).
     * El middleware admin comprova el rol a cada petició: el canvi té efecte de seguida, sense tancar sessions.
     */
    public function role(ChangeRoleRequest $request, User $user): AdminUserResource|JsonResponse
    {
        $role = $request->validated('role');

        if ($user->is($request->user())) {
            return $this->conflict('No pots canviar el teu propi rol.');
        }
        if ($user->role === $role) {
            return $this->conflict($role === 'admin' ? 'Aquest usuari ja és administrador.' : 'Aquest usuari ja no és administrador.');
        }
        if ($role === 'admin' && $user->is_blocked) {
            return $this->conflict("Desbloqueja el compte abans de fer-lo administrador.");
        }

        // Camp fora de $fillable (només el canvia l'administració): s'assigna explícitament
        $user->role = $role;
        $user->save();

        return new AdminUserResource($user->loadCount('copies'));
    }

    private function conflict(string $message): JsonResponse
    {
        return response()->json(['message' => $message], 409);
    }
}
