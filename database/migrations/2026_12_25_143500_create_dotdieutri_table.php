<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('dotdieutri', function (Blueprint $table) {
            $table->id();
            $table->foreignId('khambenh_id')->unique()->constrained('khambenh')->restrictOnDelete();
            $table->string('maba', 24)->unique();
            $table->timestamp('thoidiembatdau');
        });

        DB::table('khambenh')->select('id', 'thoidiemkham')->chunkById(500, function ($visits) {
            DB::table('dotdieutri')->insert($visits->map(fn ($visit) => [
                'khambenh_id' => $visit->id,
                'maba' => 'BA'.str_pad((string) $visit->id, 6, '0', STR_PAD_LEFT),
                'thoidiembatdau' => $visit->thoidiemkham,
            ])->all());
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('dotdieutri');
    }
};
