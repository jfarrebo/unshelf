<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ListCopiesRequest;
use App\Http\Requests\Admin\ModerationReasonRequest;
use App\Http\Resources\CopyResource;
use App\Models\BookRequest;
use App\Models\Copy;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

/**
 * Moderació d'exemplars (Figma «Administració · Exemplars»): retirar-los del catàleg i restaurar-los.
 *
 * Retirar no és eliminar: l'exemplar queda en estat «retirat» amb el motiu i la data, i es pot
 * restaurar. (Quan l'elimina el propietari, en canvi, s'esborra amb soft delete i és definitiu.)
 */
class CopyController extends Controller
{
    /**
     * GET /api/admin/copies?q=&filtre=retirats&page=
     * Cerca pel títol del llibre, el nom del propietari o la referència (EX-0142 o 142).
     */
    public function index(ListCopiesRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();

        $copies = Copy::query()
            ->with(['book', 'owner'])
            ->when($filters['q'] ?? null, function (Builder $query, string $text) {
                $reference = preg_replace('/^EX-?0*/i', '', $text);
                $query->where(fn (Builder $q) => $q
                    ->whereHas('book', fn (Builder $book) => $book->where('title', 'like', "%{$text}%"))
                    ->orWhereHas('owner', fn (Builder $owner) => $owner->where('name', 'like', "%{$text}%"))
                    ->when(ctype_digit($reference), fn (Builder $q) => $q->orWhere('id_copy', (int) $reference)));
            })
            ->when(($filters['filtre'] ?? null) === 'retirats', fn (Builder $q) => $q->where('status', 'retirat'))
            ->latest()
            ->paginate(20)
            ->withQueryString();

        return CopyResource::collection($copies)->additional([
            'counts' => [
                'tots' => Copy::count(),
                'retirats' => Copy::where('status', 'retirat')->count(),
            ],
        ]);
    }

    /**
     * POST /api/admin/copies/{copy}/remove – retirar-lo del catàleg amb un motiu.
     * - Les sol·licituds pendents es rebutgen i l'acceptada (si estava reservat) es cancel·la,
     *   automàticament i amb el seu registre a l'historial.
     * - No es pot retirar si està en préstec (el llibre és a mans del lector) ni si ja s'ha cedit.
     */
    public function remove(ModerationReasonRequest $request, Copy $copy): CopyResource|JsonResponse
    {
        return DB::transaction(function () use ($request, $copy) {
            $copy = Copy::lockForUpdate()->findOrFail($copy->id_copy);

            $error = match ($copy->status) {
                'en_prestec' => 'No es pot retirar un exemplar en préstec: el llibre és a mans del lector. Espera que el retorni.',
                'cedit' => "Aquest exemplar ja s'ha cedit i no és al catàleg.",
                'retirat' => 'Aquest exemplar ja està retirat.',
                default => null,
            };
            if ($error) {
                return response()->json(['message' => $error], 409);
            }

            $copy->requests()->whereIn('status', ['pendent', 'acceptada'])->get()
                ->each(function (BookRequest $bookRequest) {
                    $status = $bookRequest->status === 'pendent' ? 'rebutjada' : 'cancellada';
                    $bookRequest->status = $status;
                    $bookRequest->save();
                    $bookRequest->events()->create(['status' => $status, 'is_automatic' => true]);
                });

            // Fora de $fillable: només els canvien les accions (aquí, l'administració)
            $copy->status = 'retirat';
            $copy->moderated_at = now();
            $copy->moderation_reason = $request->validated('reason');
            $copy->save();

            return new CopyResource($copy->load(['book', 'owner']));
        });
    }

    /**
     * POST /api/admin/copies/{copy}/restore – tornar-lo a mostrar al catàleg (disponible).
     */
    public function restore(Copy $copy): CopyResource|JsonResponse
    {
        if ($copy->status !== 'retirat') {
            return response()->json(['message' => 'Aquest exemplar no està retirat.'], 409);
        }

        $copy->status = 'disponible';
        $copy->moderated_at = null;
        $copy->moderation_reason = null;
        $copy->save();

        return new CopyResource($copy->load(['book', 'owner']));
    }
}
