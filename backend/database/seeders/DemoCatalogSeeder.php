<?php

namespace Database\Seeders;

use App\Models\Book;
use App\Models\BookRequest;
use App\Models\Copy;
use App\Models\Genre;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Http\File;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Dades de demostració del catàleg: usuaris de diverses ciutats,
 * llibres en els quatre idiomes i exemplars amb estats, modalitats i estats de conservació variats.
 * Serveix per provar la cerca, els filtres, l'ordre i la paginació.
 *
 * Es pot executar més d'una vegada: no duplica usuaris, llibres ni exemplars.
 *
 * - En local, DatabaseSeeder l'executa sol (contrasenya per defecte: contrasenya123).
 * - A producció només s'executa si es demana expressament, després de DatabaseSeeder:
 *     php artisan db:seed --class=DemoCatalogSeeder --force
 *   La contrasenya dels usuaris és DEMO_PASSWORD (.env.production, 12 caràcters com a mínim).
 *   Mai no s'executa en arrencar el contenidor.
 */
class DemoCatalogSeeder extends Seeder
{
    /**
     * Llibres de demostració: [títol, autor, idioma, gènere, sinopsi].
     * La portada de cada llibre és a demo-covers/{slug del títol}.png, generada per codi
     * (scripts/demo-covers/generate.mjs llegeix aquesta mateixa llista).
     */
    public const BOOKS = [
        ['La plaça del Diamant', 'Mercè Rodoreda', 'catala', 'novella', "La Natàlia, a qui tothom diu Colometa, explica la seva vida a la Barcelona d'abans, durant i després de la Guerra Civil. És la història d'una dona que intenta sobreviure en un món que canvia massa de pressa, contada amb una veu senzilla i plena de detalls quotidians. El barri de Gràcia, les seves places i els seus coloms acompanyen una narració sobre la pèrdua, la fam, la soledat i, finalment, la possibilitat de tornar a començar."],
        ['Mirall trencat', 'Mercè Rodoreda', 'catala', 'novella', "La història d'una família benestant de Barcelona al llarg de tres generacions, i de la casa on viuen."],
        ['Solitud', 'Víctor Català', 'catala', 'novella', "La Mila arriba a una ermita de muntanya amb el seu marit i hi descobreix l'aïllament i la força del paisatge."],
        ['Jo confesso', 'Jaume Cabré', 'catala', 'novella', "L'Adrià Ardèvol repassa la seva vida i la història d'un violí antic que travessa segles de culpa i de bellesa. Una novel·la ambiciosa que salta d'una època a l'altra, de la Inquisició a la Barcelona de la postguerra, i que es pregunta si és possible conviure amb el mal que han fet els altres i amb el que hem fet nosaltres mateixos."],
        ['Les veus del Pamano', 'Jaume Cabré', 'catala', 'historica', 'Una mestra descobreix en un poble del Pallars una història amagada de la postguerra.'],
        ['Pa negre', 'Emili Teixidor', 'catala', 'novella', "L'Andreu creix a la Catalunya rural de la postguerra, entre la misèria i els secrets dels adults."],
        ['El temps de les cireres', 'Montserrat Roig', 'catala', 'novella', 'La Natàlia torna a Barcelona després de dotze anys fora i retroba la seva família i la ciutat.'],
        ['Terra baixa', 'Àngel Guimerà', 'catala', 'teatre', 'En Manelic baixa de la muntanya per casar-se amb la Marta, sense saber el que s\'amaga darrere del casament.'],
        ['Tirant lo Blanc', 'Joanot Martorell', 'catala', 'historica', 'Les aventures del cavaller Tirant, de les justes a Anglaterra fins a l\'imperi de Constantinoble.'],
        ['Antologia poètica', 'Miquel Martí i Pol', 'catala', 'poesia', 'Una selecció de poemes sobre la vida quotidiana, la malaltia, el país i l\'amor.'],
        ['Nada', 'Carmen Laforet', 'castella', 'novella', 'Andrea llega a Barcelona para estudiar y se instala en el piso oscuro y opresivo de su familia.'],
        ['Cien años de soledad', 'Gabriel García Márquez', 'castella', 'novella', 'La historia de la familia Buendía y del pueblo de Macondo a lo largo de siete generaciones.'],
        ['Sapiens. De animales a dioses', 'Yuval Noah Harari', 'castella', 'divulgacio', 'Un recorrido por la historia de la humanidad, desde los primeros sapiens hasta hoy.'],
        ['Manolito Gafotas', 'Elvira Lindo', 'castella', 'infantil', 'Manolito cuenta con humor su vida en el barrio madrileño de Carabanchel.'],
        ['Dune', 'Frank Herbert', 'angles', 'ciencia-ficcio', 'Paul Atreides arrives on the desert planet Arrakis, the only source of the most valuable substance in the universe.'],
        ['The Hobbit', 'J. R. R. Tolkien', 'angles', 'fantasia', 'Bilbo Baggins leaves his comfortable home to join a company of dwarves on a quest for a dragon\'s treasure.'],
        ['Le Petit Prince', 'Antoine de Saint-Exupéry', 'frances', 'infantil', 'Un aviateur perdu dans le désert rencontre un petit prince venu d\'une autre planète.'],
        ['L\'Étranger', 'Albert Camus', 'frances', 'novella', 'Meursault, un employé de bureau à Alger, raconte les jours qui suivent la mort de sa mère.'],
    ];

    /** Contrasenya local per defecte dels usuaris de demostració (12 caràcters, com exigeix el registre). */
    private const LOCAL_PASSWORD = 'contrasenya123';

    /** Fitxer de la portada generada d'un llibre (dins de demo-covers/). */
    public static function coverFile(string $title): string
    {
        return Str::slug($title).'.png';
    }

    public function run(): void
    {
        $password = $this->password();

        $genres = Genre::pluck('id_genre', 'slug');
        if ($genres->isEmpty()) {
            throw new \RuntimeException('Primer cal executar «php artisan db:seed --force» (gèneres i administració).');
        }

        $owners = collect([
            ['Marta Rius', 'marta@unshelf.test', 'Barcelona', '08012'],
            ['Jordi Puig', 'jordi@unshelf.test', 'Girona', '17001'],
            ['Laia Ferrer', 'laia@unshelf.test', 'Lleida', '25002'],
            ['Pau Soler', 'pau@unshelf.test', 'Tarragona', '43001'],
        ])->map(fn (array $u) => User::firstOrCreate(
            ['email' => $u[1]],
            ['name' => $u[0], 'password' => $password, 'city' => $u[2], 'postal_code' => $u[3]],
        ));

        // Qui fa la sol·licitud de demostració. En local ja l'ha creat DatabaseSeeder (contrasenya
        // «password»); a producció es crea aquí, amb DEMO_PASSWORD.
        User::firstOrCreate(
            ['email' => 'test@unshelf.test'],
            ['name' => 'Arnau Vidal', 'password' => $password, 'city' => 'Barcelona', 'postal_code' => '08001'],
        );


        $conditions = ['com_nou', 'bon_estat', 'acceptable'];
        $weeks = [2, 4, 8];
        $notes = [
            'Té el llom una mica gastat. Podem quedar a la plaça del barri.',
            'Com nou, només llegit una vegada.',
            'Té algunes notes a llapis als marges.',
            null,
        ];

        foreach (self::BOOKS as $i => [$title, $author, $language, $genre, $synopsis]) {
            $book = Book::firstOrCreate(
                ['title' => $title, 'author' => $author],
                ['id_genre' => $genres[$genre], 'language' => $language, 'synopsis' => $synopsis],
            );
            $this->attachCover($book);

            if ($book->copies()->exists()) {
                continue; // ja té exemplars d'una execució anterior
            }

            // D'1 a 3 exemplars per llibre, de propietaris diferents
            $copiesCount = $i % 3 + 1;
            for ($c = 0; $c < $copiesCount; $c++) {
                $n = $i + $c;
                $isLoan = $n % 3 !== 0;

                $copy = new Copy([
                    'id_book' => $book->id_book,
                    'condition' => $conditions[$n % 3],
                    'mode' => $isLoan ? 'prestec' : 'donacio',
                    'max_loan_weeks' => $isLoan ? $weeks[$n % 3] : null,
                    'notes' => $notes[$n % 4],
                ]);
                $copy->id_user_owner = $owners[$n % $owners->count()]->id_user;
                // La majoria disponibles; alguns reservats o en préstec (també visibles al catàleg)
                $copy->status = match ($n % 7) {
                    5 => 'reservat',
                    6 => 'en_prestec',
                    default => 'disponible',
                };
                // Dates escalonades perquè l'ordre «Més recents» es noti
                $copy->created_at = now()->subDays($i * 2 + $c);
                $copy->save();
            }
        }

        $this->demoRequest($owners->first());
    }

    /**
     * Contrasenya dels usuaris de demostració (DEMO_PASSWORD, llegida a config/unshelf.php).
     * A producció és obligatòria i de 12 caràcters com a mínim; en local, si no n'hi ha, la per defecte.
     */
    private function password(): string
    {
        $password = (string) config('unshelf.demo.password');
        if (app()->environment('production') && strlen($password) < 12) {
            throw new \RuntimeException('A producció cal una DEMO_PASSWORD de 12 caràcters com a mínim.');
        }

        return $password !== '' ? $password : self::LOCAL_PASSWORD;
    }

    /**
     * Portada generada del llibre: es copia al disc públic (covers/demo/) si el llibre encara no en té.
     * Així es veu igual en local i a producció (on les fotos són al volum de Docker).
     */
    private function attachCover(Book $book): void
    {
        $file = self::coverFile($book->title);
        $source = __DIR__.'/demo-covers/'.$file;
        if ($book->cover_path || ! is_file($source)) {
            return;
        }

        $book->cover_path = Storage::disk('public')->putFileAs('covers/demo', new File($source), $file);
        $book->save();
    }

    /**
     * Una sol·licitud pendent de l'usuari de proves sobre un exemplar de la Marta,
     * per veure la targeta «Sol·licitat» a la fitxa.
     */
    private function demoRequest(User $owner): void
    {
        $requester = User::where('email', 'test@unshelf.test')->first();
        $copy = Copy::where('id_user_owner', $owner->id_user)->where('status', 'disponible')->first();

        if (! $requester || ! $copy || BookRequest::where('id_user_requester', $requester->id_user)->exists()) {
            return;
        }

        // Com fa l'API: la sol·licitud, el primer esdeveniment de l'historial i el primer missatge
        $bookRequest = BookRequest::create([
            'id_copy' => $copy->id_copy,
            'id_user_requester' => $requester->id_user,
            'id_user_owner' => $owner->id_user,
            'mode' => $copy->mode,
            'loan_weeks' => $copy->mode === 'prestec' ? $copy->max_loan_weeks : null,
        ]);
        $bookRequest->events()->create(['status' => 'pendent', 'is_automatic' => false]);
        $bookRequest->messages()->create([
            'id_user_sender' => $requester->id_user,
            'body' => "Hola, {$owner->name}! M'agradaria llegir-lo. Quan et va bé quedar?",
        ]);
    }
}
