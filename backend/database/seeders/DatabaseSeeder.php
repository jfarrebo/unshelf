<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Gèneres (llista tancada de l'MVP)
        $this->call(GenreSeeder::class);

        // Compte d'administració (ADMIN_EMAIL i ADMIN_PASSWORD del .env, llegits a config/unshelf.php:
        // amb la configuració en caché, env() no funciona fora de config/).
        // A producció no es crea amb la contrasenya per defecte ni amb una de curta.
        $password = (string) config('unshelf.admin.password');
        if (app()->environment('production') && strlen($password) < 12) {
            throw new \RuntimeException('A producció cal una ADMIN_PASSWORD de 12 caràcters com a mínim.');
        }
        $admin = User::firstOrCreate(
            ['email' => config('unshelf.admin.email')],
            [
                'name' => 'Administració',
                'password' => $password !== '' ? $password : 'canvia-aquesta-contrasenya',
                'city' => 'Barcelona',
            ]
        );
        $admin->role = 'admin';   // fora de $fillable: s'assigna explícitament
        $admin->save();

        // Usuari de proves i catàleg de demostració: només en local, mai a producció
        // (l'usuari de proves té una contrasenya coneguda)
        if (app()->environment('local')) {
            User::firstOrCreate(
                ['email' => 'test@unshelf.test'],
                [
                    'name' => 'Arnau Vidal', // nom realista: es mostra a altres usuaris («Arnau vol llegir…»)
                    'password' => 'password',
                    'city' => 'Barcelona',
                ]
            );
            $this->call(DemoCatalogSeeder::class);
        }
    }
}
