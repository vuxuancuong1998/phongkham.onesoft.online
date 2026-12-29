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
        Schema::create('CSYT', function (Blueprint $table) {
            $table->id();
            $table->timestamps();
            $table->string('tencsyt', 255)->nullable();
            $table->string('diachi', 255)->nullable();
            $table->string('sodienthoai', 20)->nullable();
            $table->string('email', 255)->nullable();

             
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('CSYT');
    }
};
