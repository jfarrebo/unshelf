<?php

/**
 * Configuració pròpia d'Unshelf.
 *
 * Les variables del .env es llegeixen aquí i no directament al codi: a producció es fa
 * `php artisan config:cache` i, a partir d'aleshores, env() només funciona dins de config/.
 */
return [

    // Compte d'administració que crea el seeder (DatabaseSeeder)
    'admin' => [
        'email' => env('ADMIN_EMAIL', 'admin@unshelf.test'),
        'password' => env('ADMIN_PASSWORD'),
    ],

    // Usuaris del catàleg de demostració (DemoCatalogSeeder). A producció, obligatòria (12 caràcters o més)
    'demo' => [
        'password' => env('DEMO_PASSWORD'),
    ],

];
