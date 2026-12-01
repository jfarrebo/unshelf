<?php

use App\Http\Controllers\Api\Admin\BookController as AdminBookController;
use App\Http\Controllers\Api\Admin\CopyController as AdminCopyController;
use App\Http\Controllers\Api\Admin\SummaryController as AdminSummaryController;
use App\Http\Controllers\Api\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BookController;
use App\Http\Controllers\Api\BookRequestActionController;
use App\Http\Controllers\Api\BookRequestController;
use App\Http\Controllers\Api\CopyController;
use App\Http\Controllers\Api\GenreController;
use App\Http\Controllers\Api\MessageController;
use Illuminate\Support\Facades\Route;

/*
| Rutes de l'API d'Unshelf (prefix /api)
| PAC 2: autenticació, perfil i control de rols.
| PAC 3: llibres i exemplars.
*/

// Públiques (màxim 6 intents per minut, contra atacs de força bruta)
Route::middleware('throttle:6,1')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
});

// Catàleg públic
Route::get('/genres', [GenreController::class, 'index']);
Route::get('/books', [BookController::class, 'index']);
Route::get('/books/lookup', [BookController::class, 'lookup']);   // abans de {book:slug}: si no, "lookup" es prendria com un slug
Route::get('/books/{book:slug}', [BookController::class, 'show']);

// Usuari amb la sessió iniciada i no bloquejat
Route::middleware(['auth:sanctum', 'not.blocked'])->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);
    Route::put('/me', [AuthController::class, 'updateMe']);
    Route::post('/me/avatar', [AuthController::class, 'uploadAvatar']);
    // Màxim 6 intents per minut: no es pot endevinar la contrasenya actual provant-ne moltes
    Route::put('/me/password', [AuthController::class, 'updatePassword'])->middleware('throttle:6,1');

    // Exemplars (F2.01). Middleware can: la CopyPolicy comprova que sigui el propietari (403)
    Route::get('/me/copies', [CopyController::class, 'mine']);
    Route::post('/copies', [CopyController::class, 'store']);
    Route::get('/copies/{copy}', [CopyController::class, 'show'])->can('update', 'copy');   // per editar-lo: només el propietari
    Route::put('/copies/{copy}', [CopyController::class, 'update'])->can('update', 'copy');
    Route::patch('/copies/{copy}/status', [CopyController::class, 'updateStatus'])->can('update', 'copy');
    Route::post('/copies/{copy}/photo', [CopyController::class, 'uploadPhoto'])->can('update', 'copy');
    Route::delete('/copies/{copy}', [CopyController::class, 'destroy'])->can('delete', 'copy');

    // Sol·licituds: crear-les i consultar-les (només el lector i el propietari les poden veure)
    Route::get('/requests', [BookRequestController::class, 'index']);
    Route::post('/requests', [BookRequestController::class, 'store']);
    Route::get('/requests/{bookRequest}', [BookRequestController::class, 'show'])->can('view', 'bookRequest');

    // Canvis d'estat: el propietari accepta, rebutja, entrega i confirma el retorn; tots dos poden cancel·lar
    Route::prefix('/requests/{bookRequest}')->controller(BookRequestActionController::class)->group(function () {
        Route::post('/accept', 'accept')->can('respond', 'bookRequest');
        Route::post('/reject', 'reject')->can('respond', 'bookRequest');
        Route::post('/deliver', 'deliver')->can('respond', 'bookRequest');
        Route::post('/return', 'return')->can('respond', 'bookRequest');
        Route::post('/cancel', 'cancel')->can('cancel', 'bookRequest');
    });

    // Xat de la sol·licitud: només el lector i el propietari (com veure-la)
    Route::prefix('/requests/{bookRequest}/messages')->controller(MessageController::class)->group(function () {
        Route::get('/', 'index')->can('view', 'bookRequest');
        Route::post('/', 'store')->can('view', 'bookRequest')->middleware('throttle:30,1'); // màxim 30 per minut
        Route::post('/read', 'markRead')->can('view', 'bookRequest');
    });

    // Administració
    Route::middleware('admin')->prefix('admin')->group(function () {
        // Ruta temporal per comprovar el control de rols (PAC 2)
        Route::get('/ping', fn () => response()->json(['message' => "Accés d'administració correcte."]));

        // F7: panell, usuaris i moderació de llibres i exemplars
        Route::get('/summary', AdminSummaryController::class);

        Route::controller(AdminUserController::class)->group(function () {
            Route::get('/users', 'index');
            Route::post('/users/{user}/block', 'block');
            Route::post('/users/{user}/unblock', 'unblock');
            Route::post('/users/{user}/role', 'role');   // F7.02: usuari ↔ administrador
        });

        // Els llibres s'identifiquen per l'id: les rutes públiques fan servir el slug
        Route::controller(AdminBookController::class)->group(function () {
            Route::get('/books', 'index');
            Route::get('/books/{book:id_book}', 'show');
            Route::put('/books/{book:id_book}', 'update');
            Route::patch('/books/{book:id_book}/featured', 'featured');
        });

        Route::controller(AdminCopyController::class)->group(function () {
            Route::get('/copies', 'index');
            Route::post('/copies/{copy}/remove', 'remove');
            Route::post('/copies/{copy}/restore', 'restore');
        });
    });
});
