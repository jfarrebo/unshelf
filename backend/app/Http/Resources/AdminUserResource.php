<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/**
 * Usuari vist des de l'administració: les dades del compte i l'estat de bloqueig.
 * Inclou el correu (cal per cercar i identificar el compte), però mai el codi postal.
 */
class AdminUserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id_user' => $this->id_user,
            'name' => $this->name,
            'email' => $this->email,
            'city' => $this->city,
            'avatar_url' => $this->avatar_path ? Storage::disk('public')->url($this->avatar_path) : null,
            'role' => $this->role,
            'is_blocked' => $this->is_blocked,
            'blocked_at' => $this->blocked_at,
            'block_reason' => $this->block_reason,
            'copies_count' => $this->whenCounted('copies'),
            'created_at' => $this->created_at,
        ];
    }
}
