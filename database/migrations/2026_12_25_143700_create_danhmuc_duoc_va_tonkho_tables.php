<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('DMC_DUC_MANHOM', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('csytid');
            $table->string('manhom', 30);
            $table->string('tennhom', 150);
            $table->timestamp('ngaytao')->nullable();
            $table->timestamp('ngaycapnhat')->nullable();
            $table->unique(['csytid', 'manhom']);
            $table->unique(['csytid', 'id']);
        });

        Schema::create('DMC_DUC_DUOC', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('csytid');
            $table->string('mathuoc', 40);
            $table->string('tenthuoc', 255);
            $table->unsignedBigInteger('nhom_id');
            $table->string('hoatchat', 255)->nullable();
            $table->string('hamluong', 150)->nullable();
            $table->string('duongdung', 100)->nullable();
            $table->string('donvi', 50);
            $table->text('cachdung')->nullable();
            $table->string('hangsanxuat', 255)->nullable();
            $table->string('nuocsanxuat', 100)->nullable();
            $table->decimal('gia_nhap', 15, 2)->unsigned()->nullable();
            $table->decimal('gia_ban', 15, 2)->unsigned()->nullable();
            $table->decimal('vat_nhap', 5, 2)->unsigned()->nullable();
            $table->string('barcode', 64)->nullable();
            $table->boolean('trangthai')->default(true);
            $table->timestamp('ngaytao')->nullable();
            $table->timestamp('ngaycapnhat')->nullable();
            $table->unique(['csytid', 'mathuoc']);
            $table->index(['csytid', 'barcode']);
            $table->foreign(['csytid', 'nhom_id'])->references(['csytid', 'id'])->on('DMC_DUC_MANHOM')->restrictOnDelete();
        });

        Schema::create('DUC_TONKHO', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('csytid');
            $table->string('MA_THUOC', 40);
            $table->decimal('SOLUONG', 15, 3)->unsigned()->default(0);
            $table->string('SOLO', 50);
            $table->date('HANDUNG');
            $table->boolean('TRANGTHAI')->default(true);
            $table->timestamp('ngaytao')->nullable();
            $table->timestamp('ngaycapnhat')->nullable();
            $table->unique(['csytid', 'MA_THUOC', 'SOLO']);
            $table->index(['csytid', 'HANDUNG']);
            $table->foreign(['csytid', 'MA_THUOC'])->references(['csytid', 'mathuoc'])->on('DMC_DUC_DUOC')
                ->cascadeOnUpdate()->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('DUC_TONKHO');
        Schema::dropIfExists('DMC_DUC_DUOC');
        Schema::dropIfExists('DMC_DUC_MANHOM');
    }
};
