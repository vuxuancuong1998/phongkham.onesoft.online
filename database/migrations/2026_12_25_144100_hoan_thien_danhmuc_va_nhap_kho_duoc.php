<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('DMC_DUC_DUOC', function (Blueprint $table) {
            foreach (['gia_dv', 'gia_bh', 'gia_nhandan', 'gia_nuocngoai'] as $field) {
                $table->decimal($field, 15, 2)->unsigned()->nullable();
            }
            $table->string('nhomthau', 50)->nullable();
            $table->string('goithau', 50)->nullable();
            $table->string('qdthau', 100)->nullable();
            $table->date('ngay_qd')->nullable();
            $table->string('sdk', 100)->nullable();
        });

        Schema::create('DUC_PHIEUNHAP', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('csytid');
            $table->foreignId('nguoi_lap_id')->nullable()->constrained('users')->nullOnDelete();
            $table->uuid('khoa_yeucau')->unique();
            $table->timestamp('ngaytao');
            $table->index(['csytid', 'ngaytao']);
        });

        Schema::create('DUC_CHITIET_PHIEUNHAP', function (Blueprint $table) {
            $table->id();
            $table->foreignId('phieu_id')->constrained('DUC_PHIEUNHAP')->restrictOnDelete();
            $table->foreignId('thuoc_id')->constrained('DMC_DUC_DUOC')->restrictOnDelete();
            $table->foreignId('tonkho_id')->constrained('DUC_TONKHO')->restrictOnDelete();
            $table->string('mathuoc', 40);
            $table->string('solo', 50);
            $table->date('handung');
            $table->decimal('soluong', 15, 3)->unsigned();
            $table->decimal('gia_nhap', 15, 2)->unsigned()->nullable();
        });

        Schema::create('DUC_NHATKY', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('csytid');
            $table->string('loai', 20);
            $table->string('madoituong', 60);
            $table->string('nguoithuchien', 255);
            $table->string('hanhdong', 50);
            $table->text('chitiet');
            $table->timestamp('thoigian');
            $table->index(['csytid', 'loai', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('DUC_NHATKY');
        Schema::dropIfExists('DUC_CHITIET_PHIEUNHAP');
        Schema::dropIfExists('DUC_PHIEUNHAP');
        Schema::table('DMC_DUC_DUOC', fn (Blueprint $table) => $table->dropColumn([
            'gia_dv', 'gia_bh', 'gia_nhandan', 'gia_nuocngoai', 'nhomthau', 'goithau', 'qdthau', 'ngay_qd', 'sdk',
        ]));
    }
};
