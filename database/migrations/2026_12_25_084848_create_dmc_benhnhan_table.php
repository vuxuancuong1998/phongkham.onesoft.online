<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('DMC_BENHNHAN', function (Blueprint $table) {
            $table->id();
            $table->timestamps();
            $table->string('tenbenhnhan', 150);
            $table->date('ngaysinh');
            $table->unsignedSmallInteger('namsinh');
            $table->unsignedBigInteger('gioitinhid');
            $table->unsignedBigInteger('nghenghiepid')->nullable();
            $table->unsignedBigInteger('quocgiaid')->nullable();
            $table->string('diachi', 255)->nullable();
            $table->string('noilamviec', 255)->nullable();
            $table->string('tennguoithan', 150)->nullable();
            $table->string('dienthoainguoithan', 20)->nullable();
            $table->string('diachinguoithan', 255)->nullable();
            $table->unsignedBigInteger('csytid')->nullable();
            $table->string('sdtbenhnhan', 20)->nullable(); 
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('DMC_BENHNHAN');
    }
};
