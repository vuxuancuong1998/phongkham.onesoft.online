<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('phieu_thanhtoan', function (Blueprint $table) {
            $table->id();
            $table->foreignId('khambenh_id')->constrained('khambenh')->restrictOnDelete();
            $table->foreignId('nguoi_lap_id')->constrained('users')->restrictOnDelete();
            $table->uuid('khoa_yeucau')->unique();
            $table->string('loai', 12);
            $table->string('hinhthuc', 15);
            $table->unsignedTinyInteger('quay');
            $table->decimal('tong_chiphi', 24, 2);
            $table->decimal('miengiam', 24, 2)->default(0);
            $table->decimal('sotien', 24, 2);
            $table->string('hoten_benhnhan');
            $table->string('lydo', 500)->nullable();
            $table->string('ghichu', 500)->nullable();
            $table->timestamp('ngay_lap');
            $table->timestamp('ngay_duyet')->nullable();
            $table->foreignId('nguoi_duyet_id')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamp('ngay_huy')->nullable();
            $table->foreignId('nguoi_huy_id')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('lydo_huy', 500)->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('phieu_thanhtoan');
    }
};
