<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['maicd10' => 50, 'tenicd10' => 255, 'maicdyhct' => 50, 'tenicdyhct' => 255] as $column => $length) {
            if (! Schema::hasColumn('DMC_ICD', $column)) {
                Schema::table('DMC_ICD', fn (Blueprint $table) => $table->string($column, $length)->nullable());
            }
        }
    }

    public function down(): void
    {
        // Reconcile installations created before the ICD columns were added.
        // Existing and imported catalog columns are retained on rollback.
    }
};
