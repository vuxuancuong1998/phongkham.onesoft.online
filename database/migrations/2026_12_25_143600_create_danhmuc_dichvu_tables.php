<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('DMC_MANHOM', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('csytid');
            $table->string('manhom', 30);
            $table->string('tennhom', 150);
            $table->timestamp('ngaytao')->nullable();
            $table->timestamp('ngaycapnhat')->nullable();
            $table->unique(['csytid', 'manhom']);
            $table->unique(['csytid', 'id']);
        });

        Schema::create('DMC_DICHVU', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('csytid');
            $table->string('madichvu', 30);
            $table->string('tendichvu', 255);
            $table->string('donvitinh', 50);
            $table->decimal('gia', 15, 2);
            $table->unsignedBigInteger('nhom_id');
            $table->boolean('trangthai')->default(true);
            $table->timestamp('ngaytao')->nullable();
            $table->timestamp('ngaycapnhat')->nullable();
            $table->unique(['csytid', 'madichvu']);
            $table->foreign(['csytid', 'nhom_id'])->references(['csytid', 'id'])->on('DMC_MANHOM')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('DMC_DICHVU');
        Schema::dropIfExists('DMC_MANHOM');
    }
};
