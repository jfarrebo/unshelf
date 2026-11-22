<?php

namespace App\Policies;

use App\Models\BookRequest;
use App\Models\Copy;
use App\Models\User;
use Illuminate\Auth\Access\Response;

/**
 * Qui pot veure o crear una sol·licitud (si no, 403).
 * Si l'acció és possible segons l'estat (409) ho decideix el controlador.
 */
class BookRequestPolicy
{
    /**
     * Només hi participen dues persones: qui la fa (lector) i qui té l'exemplar (propietari).
     */
    public function view(User $user, BookRequest $bookRequest): Response
    {
        return $user->id_user === $bookRequest->id_user_requester || $user->id_user === $bookRequest->id_user_owner
            ? Response::allow()
            : Response::deny('Aquesta sol·licitud no és teva.');
    }

    /**
     * Acceptar, rebutjar, entregar i retornar: només el propietari de l'exemplar.
     */
    public function respond(User $user, BookRequest $bookRequest): Response
    {
        return $user->id_user === $bookRequest->id_user_owner
            ? Response::allow()
            : Response::deny("Només el propietari de l'exemplar pot fer aquesta acció.");
    }

    /**
     * Cancel·lar: qualsevol de les dues persones. En quin estat ho pot fer cadascuna
     * (el lector, pendent o acceptada; el propietari, acceptada) ho decideix el controlador (409).
     */
    public function cancel(User $user, BookRequest $bookRequest): Response
    {
        return $this->view($user, $bookRequest);
    }

    /**
     * No es pot sol·licitar un exemplar propi.
     */
    public function create(User $user, Copy $copy): Response
    {
        return $copy->id_user_owner !== $user->id_user
            ? Response::allow()
            : Response::deny('No pots sol·licitar un exemplar teu.');
    }
}
