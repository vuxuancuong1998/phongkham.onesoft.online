<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('configs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('csytid')->constrained('CSYT')->restrictOnDelete();
            $table->string('ma_cau_hinh', 80);
            $table->string('nhom', 100);
            $table->string('ten_cau_hinh', 255);
            $table->text('gia_tri');
            $table->text('mo_ta')->nullable();
            $table->boolean('khoa_chinh_sua')->default(false);
            $table->timestamps();
            $table->unique(['csytid', 'ma_cau_hinh']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('configs');
    }
};
