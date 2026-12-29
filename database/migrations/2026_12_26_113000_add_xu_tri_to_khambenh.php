<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('khambenh', function (Blueprint $table) {
            $table->string('loai_xu_tri', 20)->nullable();
            $table->date('ngay_hen_kham')->nullable();
            $table->text('loi_dan_hen_kham')->nullable();
            $table->timestamp('thoidiem_xu_tri')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('khambenh', fn (Blueprint $table) => $table->dropColumn([
            'loai_xu_tri', 'ngay_hen_kham', 'loi_dan_hen_kham', 'thoidiem_xu_tri',
        ]));
    }
};
