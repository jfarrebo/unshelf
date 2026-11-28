<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMessageRequest;
use App\Http\Resources\MessageResource;
use App\Models\BookRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

/**
 * Xat d'una sol·licitud (F4): només hi participen el lector i el propietari
 * (la policy BookRequestPolicy::view s'aplica a les rutes; si no, 403).
 *
 * El xat està obert mentre la sol·licitud és activa (pendent, acceptada o en préstec).
 * Quan es tanca (finalitzada, rebutjada o cancel·lada), la conversa queda només de lectura.
 * Els missatges nous es recullen fent consultes periòdiques des del front-end (polling);
 * el temps real (WebSockets) és de segona iteració.
 */
class MessageController extends Controller
{
    /**
     * GET /api/requests/{bookRequest}/messages – la conversa, del més antic al més recent.
     */
    public function index(BookRequest $bookRequest): AnonymousResourceCollection
    {
        return MessageResource::collection($bookRequest->messages()->get());
    }

    /**
     * POST /api/requests/{bookRequest}/messages – enviar un missatge.
     */
    public function store(StoreMessageRequest $request, BookRequest $bookRequest): JsonResponse
    {
        if (! in_array($bookRequest->status, BookRequest::ACTIVE_STATUSES, true)) {
            return response()->json(['message' => 'Aquesta conversa està tancada: la sol·licitud ja ha acabat.'], 409);
        }

        $message = $bookRequest->messages()->create([
            'id_user_sender' => $request->user()->id_user,
            'body' => $request->validated('body'),
        ]);

        // Un missatge és activitat: la sol·licitud puja a la llista (ordenada per updated_at)
        $bookRequest->touch();

        return (new MessageResource($message))->response()->setStatusCode(201);
    }

    /**
     * POST /api/requests/{bookRequest}/messages/read – marca com a llegits els missatges
     * de l'altra persona (els propis no). Permet mostrar «Llegit» a qui els ha enviat.
     */
    public function markRead(Request $request, BookRequest $bookRequest): Response
    {
        $bookRequest->messages()
            ->where('id_user_sender', '!=', $request->user()->id_user)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->noContent();
    }
}
