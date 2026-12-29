<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('phieu_chidinh', function (Blueprint $table) {
            $table->id();
            $table->foreignId('khambenh_id')->constrained('khambenh')->restrictOnDelete();
            $table->foreignId('nguoi_lap_id')->constrained('users')->restrictOnDelete();
            $table->uuid('khoa_yeucau')->unique();
            $table->string('loaiphieu', 15);
            $table->text('loidan')->nullable();
            $table->timestamp('thoigianhen')->nullable();
            $table->unsignedSmallInteger('songayhen')->nullable();
            $table->timestamp('ngaytao');
        });

        Schema::create('chitiet_chidinh_dichvu', function (Blueprint $table) {
            $table->id();
            $table->foreignId('phieu_id')->constrained('phieu_chidinh')->restrictOnDelete();
            $table->foreignId('dichvu_id')->constrained('DMC_DICHVU')->restrictOnDelete();
            $table->string('madichvu', 30);
            $table->string('tendichvu', 255);
            $table->string('donvitinh', 50);
            $table->unsignedSmallInteger('soluong');
            $table->decimal('dongia', 15, 2);
            $table->decimal('thanhtien', 24, 2);
            $table->string('ghichu', 500)->nullable();
            $table->string('loaimau', 100)->nullable();
            $table->string('phongthuchien', 150)->nullable();
            $table->string('vitri_pttt', 150)->nullable();
        });

        Schema::create('chitiet_chidinh_thuoc', function (Blueprint $table) {
            $table->id();
            $table->foreignId('phieu_id')->constrained('phieu_chidinh')->restrictOnDelete();
            $table->foreignId('thuoc_id')->constrained('DMC_DUC_DUOC')->restrictOnDelete();
            $table->string('mathuoc', 40);
            $table->string('tenthuoc', 255);
            $table->string('donvi', 50);
            $table->string('duongdung', 100);
            $table->unsignedSmallInteger('songay');
            foreach (['lieusang', 'lieutrua', 'lieuchieu', 'lieutoi'] as $column) {
                $table->decimal($column, 9, 3)->nullable();
            }
            $table->decimal('soluong', 12, 3);
            $table->decimal('dongia', 15, 2)->nullable();
            $table->decimal('thanhtien', 24, 2)->nullable();
            $table->string('lieudung', 255)->nullable();
            $table->string('cachdung', 500);
            $table->string('ghichu', 500)->nullable();
        });

        Schema::create('mau_chidinh', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('csytid');
            $table->string('loaiphieu', 15);
            $table->string('tenmau', 100);
            $table->json('noidung');
            $table->unique(['csytid', 'loaiphieu', 'tenmau']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mau_chidinh');
        Schema::dropIfExists('chitiet_chidinh_thuoc');
        Schema::dropIfExists('chitiet_chidinh_dichvu');
        Schema::dropIfExists('phieu_chidinh');
    }
};
