<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StatusChangeRequest;
use App\Http\Resources\BookRequestResource;
use App\Models\BookRequest;
use App\Models\Copy;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Canvis d'estat d'una sol·licitud (F3.02–F3.05), cadascun en una ruta pròpia.
 *
 *   pendent ──accept──▶ acceptada ──deliver──▶ en_prestec ──return──▶ finalitzada   (préstec)
 *                                 └─deliver──▶ finalitzada                          (donació)
 *   pendent ──reject──▶ rebutjada
 *   pendent / acceptada ──cancel──▶ cancellada
 *
 * Qui pot fer cada acció ho comprova la policy a la ruta (403); si l'estat actual ho permet,
 * aquest controlador (409). Cada acció modifica la sol·licitud, l'exemplar i l'historial
 * dins d'una transacció, i registra el canvi a request_events.
 */
class BookRequestActionController extends Controller
{
    /**
     * Acceptar (propietari): l'exemplar queda reservat i les altres sol·licituds pendents
     * d'aquest exemplar es rebutgen automàticament.
     */
    public function accept(BookRequest $bookRequest): BookRequestResource|JsonResponse
    {
        return $this->transition($bookRequest, ['pendent'], 'Només es pot acceptar una sol·licitud pendent.',
            function (BookRequest $request, Copy $copy) {
                // Disponible o pausat: el propietari pot acceptar encara que l'hagi amagat del catàleg
                if (! $copy->isEditable() || $copy->trashed()) {
                    return $this->conflict("L'exemplar ja no està disponible.");
                }

                $this->changeStatus($request, 'acceptada');
                $this->setCopyStatus($copy, 'reservat');

                $copy->requests()
                    ->where('status', 'pendent')
                    ->whereKeyNot($request->id_book_request)
                    ->get()
                    ->each(fn (BookRequest $other) => $this->changeStatus($other, 'rebutjada', automatic: true));
            });
    }

    /**
     * Rebutjar (propietari), amb un missatge opcional al xat.
     */
    public function reject(StatusChangeRequest $input, BookRequest $bookRequest): BookRequestResource|JsonResponse
    {
        return $this->transition($bookRequest, ['pendent'], 'Només es pot rebutjar una sol·licitud pendent.',
            function (BookRequest $request) use ($input) {
                $this->changeStatus($request, 'rebutjada');
                $this->addMessage($request, $input);
            });
    }

    /**
     * Entregar (propietari): el llibre ha canviat de mans.
     * Préstec: en préstec fins a due_date = avui + loan_weeks. Donació: finalitzada i l'exemplar, cedit.
     */
    public function deliver(BookRequest $bookRequest): BookRequestResource|JsonResponse
    {
        return $this->transition($bookRequest, ['acceptada'], 'Només es pot entregar una sol·licitud acceptada.',
            function (BookRequest $request, Copy $copy) {
                if ($request->mode === 'prestec') {
                    $request->due_date = today()->addWeeks($request->loan_weeks);
                    $this->changeStatus($request, 'en_prestec');
                    $this->setCopyStatus($copy, 'en_prestec');
                } else {
                    $this->changeStatus($request, 'finalitzada');
                    $this->setCopyStatus($copy, 'cedit');
                }
            });
    }

    /**
     * Retornar (propietari, que és qui sap que ha recuperat el llibre): l'exemplar torna a estar disponible.
     */
    public function return(BookRequest $bookRequest): BookRequestResource|JsonResponse
    {
        return $this->transition($bookRequest, ['en_prestec'], 'Només es pot retornar un llibre en préstec.',
            function (BookRequest $request, Copy $copy) {
                $this->changeStatus($request, 'finalitzada');
                $this->setCopyStatus($copy, 'disponible');
            });
    }

    /**
     * Cancel·lar, amb un missatge opcional al xat.
     * - Lector: si està pendent (ja no la vol) o acceptada (abans de l'entrega).
     * - Propietari: si està acceptada (p. ex. el lector no es presenta). Si està pendent, la rebutja.
     * Si estava acceptada, l'exemplar deixa d'estar reservat.
     */
    public function cancel(StatusChangeRequest $input, BookRequest $bookRequest): BookRequestResource|JsonResponse
    {
        $isOwner = $input->user()->id_user === $bookRequest->id_user_owner;
        $allowed = $isOwner ? ['acceptada'] : ['pendent', 'acceptada'];
        $error = $isOwner
            ? 'Només pots cancel·lar una sol·licitud acceptada. Si està pendent, rebutja-la.'
            : 'Només pots cancel·lar una sol·licitud pendent o acceptada.';

        return $this->transition($bookRequest, $allowed, $error,
            function (BookRequest $request, Copy $copy) use ($input) {
                if ($request->status === 'acceptada') {
                    $this->setCopyStatus($copy, 'disponible');
                }
                $this->changeStatus($request, 'cancellada');
                $this->addMessage($request, $input);
            });
    }

    /**
     * Esquelet comú de totes les accions:
     * 1. Bloqueja la sol·licitud i l'exemplar (dues accions alhora no poden partir del mateix estat).
     * 2. Comprova que l'estat actual permet l'acció (si no, 409).
     * 3. Aplica els canvis i retorna la sol·licitud actualitzada.
     * Si alguna cosa falla, la transacció es desfà sencera.
     */
    private function transition(BookRequest $bookRequest, array $from, string $error, Closure $apply): BookRequestResource|JsonResponse
    {
        return DB::transaction(function () use ($bookRequest, $from, $error, $apply) {
            $request = BookRequest::lockForUpdate()->findOrFail($bookRequest->id_book_request);
            $copy = Copy::withTrashed()->lockForUpdate()->findOrFail($request->id_copy);

            if (! in_array($request->status, $from, true)) {
                return $this->conflict($error);
            }

            $result = $apply($request, $copy);
            if ($result instanceof JsonResponse) {
                return $result;
            }

            return new BookRequestResource($request->load(['copy.book.genre', 'requester', 'owner', 'events']));
        });
    }

    /**
     * Nou estat i el seu registre a l'historial (is_automatic si el fa el sistema).
     */
    private function changeStatus(BookRequest $request, string $status, bool $automatic = false): void
    {
        $request->status = $status;
        $request->save();
        $request->events()->create(['status' => $status, 'is_automatic' => $automatic]);
    }

    /**
     * L'estat de l'exemplar és fora de $fillable (cap formulari el pot canviar): s'assigna explícitament.
     */
    private function setCopyStatus(Copy $copy, string $status): void
    {
        $copy->status = $status;
        $copy->save();
    }

    /**
     * Missatge opcional de rebutjar o cancel·lar: es desa al xat de la sol·licitud.
     */
    private function addMessage(BookRequest $request, Request $input): void
    {
        $body = trim((string) $input->input('message'));
        if ($body !== '') {
            $request->messages()->create(['id_user_sender' => $input->user()->id_user, 'body' => $body]);
        }
    }

    private function conflict(string $message): JsonResponse
    {
        return response()->json(['message' => $message], 409);
    }
}
