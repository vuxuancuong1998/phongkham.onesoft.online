<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('khambenh', function (Blueprint $table) {
            $table->id();
            $table->uuid('request_key')->unique();
            $table->foreignId('benhnhan_id')->constrained('DMC_BENHNHAN')->restrictOnDelete();
            $table->foreignId('nguoi_kham_id')->constrained('users')->restrictOnDelete();
            $table->timestamp('thoidiemkham');
            $table->text('symptoms')->nullable();
            $table->text('disease_stage')->nullable();
            $table->text('illness_history')->nullable();
            $table->text('personal_history')->nullable();
            $table->text('family_history')->nullable();
            $table->unsignedSmallInteger('pulse')->nullable();
            $table->decimal('temperature', 4, 1)->nullable();
            $table->unsignedSmallInteger('systolic')->nullable();
            $table->unsignedSmallInteger('diastolic')->nullable();
            $table->unsignedSmallInteger('respiratory_rate')->nullable();
            $table->unsignedTinyInteger('spo2')->nullable();
            $table->decimal('weight', 6, 1)->nullable();
            $table->decimal('height', 6, 1)->nullable();
            $table->text('general_exam')->nullable();
            $table->text('system_exam')->nullable();
            $table->text('initial_diagnosis')->nullable();
            $table->foreignId('primary_icd_id')->nullable()->constrained('DMC_ICD')->restrictOnDelete();
            $table->json('secondary_diagnoses')->nullable();
            $table->text('diagnosis_note')->nullable();
            $table->text('notes')->nullable();
            $table->text('test_results')->nullable();
            $table->text('management_plan')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('khambenh');
    }
};
