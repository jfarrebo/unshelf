<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\File;

/**
 * POST /api/me/avatar: foto del perfil (multipart/form-data).
 */
class UploadAvatarRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;   // ja passa pel middleware auth:sanctum: cadascú canvia només la seva
    }

    public function rules(): array
    {
        return [
            'avatar' => ['required', File::image()->types(['jpg', 'jpeg', 'png'])->max(5 * 1024)],
        ];
    }

    public function messages(): array
    {
        return [
            'avatar.required' => 'Selecciona una foto.',
            'avatar.image' => 'La foto ha de ser JPG o PNG.',
            'avatar.mimes' => 'La foto ha de ser JPG o PNG.',
            'avatar.max' => 'La foto no pot superar els 5 MB.',
            'avatar.uploaded' => "No s'ha pogut pujar la foto (màx. 5 MB).",
        ];
    }
}
