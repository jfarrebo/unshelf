<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Missatge del xat d'una sol·licitud.
 * is_mine: l'ha enviat l'usuari actual (bombolla a la dreta); read_at: l'altra persona ja l'ha llegit.
 * No s'hi inclou el remitent sencer: al xat només hi ha dues persones i el front-end ja les té.
 */
class MessageResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id_message' => $this->id_message,
            'body' => $this->body,
            'is_mine' => $request->user()?->id_user === $this->id_user_sender,
            'read_at' => $this->read_at,
            'created_at' => $this->created_at,
        ];
    }
}
