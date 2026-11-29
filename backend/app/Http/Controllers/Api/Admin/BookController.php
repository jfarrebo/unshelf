<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\FeatureBookRequest;
use App\Http\Requests\Admin\ListBooksRequest;
use App\Http\Requests\Admin\UpdateBookRequest;
use App\Http\Resources\BookResource;
use App\Models\Book;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Moderació de llibres (Figma «Administració · Llibres» i «Edita la fitxa»):
 * corregir la fitxa compartida i triar els destacats de la pàgina d'inici.
 * A les rutes el llibre s'identifica per l'id ({book:id_book}), no pel slug.
 */
class BookController extends Controller
{
    /**
     * GET /api/admin/books?q=&filtre=destacats&page=
     * Cerca per títol, autoria o ISBN. Tots els llibres, encara que no tinguin cap exemplar visible.
     */
    public function index(ListBooksRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();

        $books = Book::query()
            ->with('genre')
            ->withCount('copies')
            ->when($filters['q'] ?? null, function (Builder $query, string $text) {
                $isbn = Book::normalizeIsbn($text);
                $query->where(fn (Builder $q) => $q
                    ->where('title', 'like', "%{$text}%")
                    ->orWhere('author', 'like', "%{$text}%")
                    ->when($isbn, fn (Builder $q) => $q->orWhere('isbn', 'like', "%{$isbn}%")));
            })
            ->when(($filters['filtre'] ?? null) === 'destacats', fn (Builder $q) => $q->where('is_featured', true))
            ->orderByDesc('is_featured')
            ->orderBy('title')
            ->paginate(20)
            ->withQueryString();

        return BookResource::collection($books)->additional([
            'counts' => [
                'tots' => Book::count(),
                'destacats' => Book::where('is_featured', true)->count(),
            ],
        ]);
    }

    /**
     * GET /api/admin/books/{book} – la fitxa, per omplir el formulari d'edició.
     */
    public function show(Book $book): BookResource
    {
        return new BookResource($book->load('genre')->loadCount('copies'));
    }

    /**
     * PUT /api/admin/books/{book} – corregir la fitxa. El slug no canvia (els enllaços continuen funcionant).
     */
    public function update(UpdateBookRequest $request, Book $book): BookResource
    {
        $data = $request->validated();

        $book->fill(collect($data)->except('is_featured')->all());
        $book->is_featured = $data['is_featured'];   // fora de $fillable: només el canvia l'administració
        $book->save();

        return new BookResource($book->load('genre')->loadCount('copies'));
    }

    /**
     * PATCH /api/admin/books/{book}/featured – destacar-lo a la pàgina d'inici o treure'l.
     */
    public function featured(FeatureBookRequest $request, Book $book): BookResource
    {
        $book->is_featured = $request->validated('is_featured');
        $book->save();

        return new BookResource($book->load('genre')->loadCount('copies'));
    }
}
