<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ListBookRequestsRequest;
use App\Http\Requests\StoreBookRequestRequest;
use App\Http\Resources\BookRequestResource;
use App\Models\BookRequest;
use App\Models\Copy;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * Sol·licituds d'exemplars (F3): crear-les i consultar-les.
 * Els canvis d'estat (acceptar, rebutjar, entregar, retornar, cancel·lar) són rutes pròpies.
 */
class BookRequestController extends Controller
{
    /**
     * GET /api/requests – sol·licituds de l'usuari: enviades (lector), rebudes (propietari) o totes,
     * de la que ha tingut activitat més recent a la més antiga.
     */
    public function index(ListBookRequestsRequest $request): AnonymousResourceCollection
    {
        $userId = $request->user()->id_user;
        $type = $request->validated('type');

        $requests = BookRequest::query()
            ->when($type === 'enviades', fn (Builder $q) => $q->where('id_user_requester', $userId))
            ->when($type === 'rebudes', fn (Builder $q) => $q->where('id_user_owner', $userId))
            ->when($type === null, fn (Builder $q) => $q->where(
                fn (Builder $mine) => $mine->where('id_user_requester', $userId)->orWhere('id_user_owner', $userId),
            ))
            ->when($request->validated('status'), fn (Builder $q, array $statuses) => $q->whereIn('status', $statuses))
            ->with(['copy.book', 'requester', 'owner', 'firstMessage'])
            // Missatges de l'altra persona que encara no he llegit (avís a la targeta)
            ->withCount(['messages as unread_count' => fn (Builder $messages) => $messages
                ->where('id_user_sender', '!=', $userId)
                ->whereNull('read_at')])
            ->orderByDesc('updated_at')
            ->orderByDesc('id_book_request') // desempat estable per a la paginació
            ->paginate(20)
            ->withQueryString();

        // Comptadors per a les pestanyes: enviades en curs i rebudes pendents de resposta
        return BookRequestResource::collection($requests)->additional([
            'counts' => [
                'enviades' => BookRequest::where('id_user_requester', $userId)
                    ->whereIn('status', BookRequest::ACTIVE_STATUSES)->count(),
                'rebudes' => BookRequest::where('id_user_owner', $userId)
                    ->where('status', 'pendent')->count(),
            ],
        ]);
    }

    /**
     * POST /api/requests – F3.01: sol·licitar un exemplar.
     *
     * En una sola transacció: la sol·licitud (pendent), el primer esdeveniment de l'historial
     * i el primer missatge del xat. L'exemplar continua disponible fins que el propietari accepti.
     */
    public function store(StoreBookRequestRequest $request): JsonResponse
    {
        $user = $request->user();

        return DB::transaction(function () use ($request, $user) {
            // Bloqueja la fila de l'exemplar fins al final de la transacció: si dues persones
            // el sol·liciten alhora, la segona espera i ja veu la sol·licitud de la primera.
            $copy = Copy::with('owner')->lockForUpdate()->findOrFail($request->validated('id_copy'));

            Gate::authorize('create', [BookRequest::class, $copy]); // exemplar propi → 403

            if ($copy->status !== 'disponible' || $copy->owner->is_blocked) {
                return $this->conflict('Aquest exemplar no està disponible ara mateix.');
            }

            $alreadyRequested = $copy->requests()
                ->where('id_user_requester', $user->id_user)
                ->whereIn('status', BookRequest::ACTIVE_STATUSES)
                ->exists();

            if ($alreadyRequested) {
                return $this->conflict('Ja has sol·licitat aquest exemplar.');
            }

            $bookRequest = BookRequest::create([
                'id_copy' => $copy->id_copy,
                'id_user_requester' => $user->id_user,
                'id_user_owner' => $copy->id_user_owner, // es desa per no dependre de l'exemplar
                'mode' => $copy->mode,
                'loan_weeks' => $copy->mode === 'prestec' ? $request->validated('loan_weeks') : null,
            ]);

            $bookRequest->events()->create(['status' => 'pendent', 'is_automatic' => false]);
            // El missatge és opcional: si n'hi ha, és el primer del xat (si no, el xat comença buit)
            $message = trim((string) $request->validated('message'));
            if ($message !== '') {
                $bookRequest->messages()->create([
                    'id_user_sender' => $user->id_user,
                    'body' => $message,
                ]);
            }

            return (new BookRequestResource($this->loadDetail($bookRequest->refresh())))
                ->response()
                ->setStatusCode(201);
        });
    }

    /**
     * GET /api/requests/{bookRequest} – detall amb l'exemplar, les dues persones i l'historial.
     * La ruta comprova amb la policy que l'usuari hi participi (si no, 403).
     */
    public function show(BookRequest $bookRequest): BookRequestResource
    {
        return new BookRequestResource($this->loadDetail($bookRequest));
    }

    private function loadDetail(BookRequest $bookRequest): BookRequest
    {
        return $bookRequest->load(['copy.book.genre', 'requester', 'owner', 'events', 'firstMessage']);
    }

    private function conflict(string $message): JsonResponse
    {
        return response()->json(['message' => $message], 409);
    }
}
