<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('so_dien_thoai', 20)->nullable();
            $table->string('ten_phong_kham', 255)->nullable();
            $table->string('dia_chi_phong_kham', 500)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['so_dien_thoai', 'ten_phong_kham', 'dia_chi_phong_kham']);
        });
    }
};
