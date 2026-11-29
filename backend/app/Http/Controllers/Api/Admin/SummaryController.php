<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Book;
use App\Models\Copy;
use App\Models\User;
use Illuminate\Http\JsonResponse;

/**
 * GET /api/admin/summary – comptadors del panell d'administració (Figma «Administració · Panell»).
 */
class SummaryController extends Controller
{
    public function __invoke(): JsonResponse
    {
        return response()->json([
            'data' => [
                'users' => [
                    'active' => User::where('is_blocked', false)->count(),
                    'blocked' => User::where('is_blocked', true)->count(),
                    'admins' => User::where('role', 'admin')->count(),
                ],
                'books' => [
                    'total' => Book::count(),
                    'featured' => Book::where('is_featured', true)->count(),
                ],
                // Els exemplars eliminats pel propietari (soft delete) no compten
                'copies' => [
                    'total' => Copy::count(),
                    'removed' => Copy::where('status', 'retirat')->count(),
                ],
            ],
        ]);
    }
}
