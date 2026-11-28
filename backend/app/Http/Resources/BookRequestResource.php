<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Sol·licitud. Les dues persones es mostren amb les dades públiques (mai el correu ni el codi postal).
 * role: el paper de l'usuari actual en aquesta sol·licitud, perquè el front-end sàpiga
 * quines accions li pot oferir (el propietari accepta o rebutja; el lector cancel·la).
 */
class BookRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id_book_request' => $this->id_book_request,
            'mode' => $this->mode,
            'loan_weeks' => $this->loan_weeks,
            'status' => $this->status,
            'due_date' => $this->due_date?->toDateString(),
            // Missatge de presentació del lector (primer missatge del xat)
            'message' => $this->whenLoaded('firstMessage', fn () => $this->firstMessage?->body),
            'unread_count' => $this->whenCounted('unread_count'),
            'role' => $request->user()?->id_user === $this->id_user_owner ? 'propietari' : 'lector',
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
            'copy' => new CopyResource($this->whenLoaded('copy')),
            'requester' => new PublicUserResource($this->whenLoaded('requester')),
            'owner' => new PublicUserResource($this->whenLoaded('owner')),
            'events' => RequestEventResource::collection($this->whenLoaded('events')),
        ];
    }
}
