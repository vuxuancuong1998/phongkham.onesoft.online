<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('khambenh', function (Blueprint $table) {
            $table->foreignId('cong_kham_id')->nullable()->constrained('DMC_DICHVU')->restrictOnDelete();
            $table->string('ten_cong_kham', 255)->nullable();
            $table->decimal('gia_cong_kham', 15, 2)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('khambenh', function (Blueprint $table) {
            $table->dropConstrainedForeignId('cong_kham_id');
            $table->dropColumn(['ten_cong_kham', 'gia_cong_kham']);
        });
    }
};
