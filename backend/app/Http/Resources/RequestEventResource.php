<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Canvi d'estat d'una sol·licitud (línia de temps de la fitxa de la sol·licitud).
 * is_automatic: el canvi l'ha fet el sistema (p. ex. rebutjada en acceptar-ne una altra).
 */
class RequestEventResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'status' => $this->status,
            'is_automatic' => $this->is_automatic,
            'created_at' => $this->created_at,
        ];
    }
}
