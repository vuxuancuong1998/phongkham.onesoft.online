<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('DUC_DONBAN', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('csytid');
            $table->foreignId('nguoi_lap_id')->constrained('users')->restrictOnDelete();
            $table->uuid('khoa_yeucau')->unique();
            $table->char('ma_noidung', 64);
            $table->string('khachhang', 150)->nullable();
            $table->string('cuahang', 50);
            $table->string('quay', 30);
            $table->string('hinhthuc', 40);
            $table->string('chedo_in', 40);
            $table->string('ghichu', 1000)->nullable();
            foreach (['tien_hang', 'giamgia', 'thanh_tien', 'tien_nhan'] as $field) {
                $table->decimal($field, 24, 2)->nullable();
            }
            $table->timestamp('ngayban')->nullable();
            $table->timestamp('ngayhuy')->nullable();
            $table->foreignId('nguoi_huy_id')->nullable()->constrained('users')->restrictOnDelete();
            $table->index(['csytid', 'ngayban', 'id']);
        });

        Schema::create('DUC_CHITIET_DONBAN', function (Blueprint $table) {
            $table->id();
            $table->foreignId('donban_id')->constrained('DUC_DONBAN')->restrictOnDelete();
            $table->foreignId('thuoc_id')->constrained('DMC_DUC_DUOC')->restrictOnDelete();
            $table->foreignId('tonkho_id')->constrained('DUC_TONKHO')->restrictOnDelete();
            $table->string('mathuoc', 40);
            $table->string('tenthuoc', 255);
            $table->string('donvi', 50);
            $table->string('solo', 50);
            $table->date('handung');
            $table->decimal('soluong', 15, 3);
            $table->decimal('dongia', 15, 2);
            $table->decimal('thanhtien', 24, 2);
            $table->string('huongdan', 500)->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('DUC_CHITIET_DONBAN');
        Schema::dropIfExists('DUC_DONBAN');
    }
};
