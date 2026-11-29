<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Administració (F7): quan i per què s'ha bloquejat un usuari o retirat un exemplar.
 * Es desa només l'última acció de moderació de cada fila (el registre complet
 * d'accions queda per a la segona iteració).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('blocked_at')->nullable()->after('is_blocked');
            $table->string('block_reason', 255)->nullable()->after('blocked_at');
        });

        Schema::table('copies', function (Blueprint $table) {
            $table->timestamp('moderated_at')->nullable()->after('status');
            $table->string('moderation_reason', 255)->nullable()->after('moderated_at');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['blocked_at', 'block_reason']);
        });

        Schema::table('copies', function (Blueprint $table) {
            $table->dropColumn(['moderated_at', 'moderation_reason']);
        });
    }
};
