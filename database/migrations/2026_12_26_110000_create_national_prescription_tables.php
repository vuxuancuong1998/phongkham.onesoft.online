<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('phieu_chidinh', fn (Blueprint $table) => $table->softDeletes());
        Schema::table('DMC_DUC_DUOC', fn (Blueprint $table) => $table->string('ma_thuoc_quoc_gia', 20)->nullable());

        Schema::create('national_prescription_configs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('csytid')->unique();
            $table->string('facility_code', 40);
            $table->string('code_prefix', 5);
            $table->text('password')->nullable();
            $table->string('lookup_app')->nullable();
            $table->text('lookup_key')->nullable();
            $table->unsignedSmallInteger('treatment_code')->nullable();
            $table->boolean('auto_send')->default(false);
            $table->timestamps();
        });

        Schema::create('national_prescription_doctors', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('csytid');
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->string('doctor_code', 40);
            $table->text('password')->nullable();
            $table->text('token')->nullable();
            $table->timestamp('token_expires_at')->nullable();
            $table->timestamp('linked_at')->nullable();
            $table->timestamps();
            $table->unique(['csytid', 'user_id']);
        });

        Schema::create('national_prescription_syncs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('csytid')->index();
            $table->foreignId('order_id')->unique()->constrained('phieu_chidinh')->restrictOnDelete();
            $table->string('national_prescription_code', 14)->nullable()->unique();
            $table->unsignedTinyInteger('sync_status')->default(0);
            $table->longText('payload');
            $table->timestamp('queued_at')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->timestamp('synced_at')->nullable();
            $table->timestamp('check_after')->nullable();
            $table->unsignedSmallInteger('retry_count')->default(0);
            $table->string('error_message')->nullable();
            $table->string('change_request', 10)->nullable();
            $table->text('cancel_reason')->nullable();
            $table->timestamp('cancel_requested_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->foreignId('cancelled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('national_cancelled_at')->nullable();
            $table->foreignId('replaced_prescription_id')->nullable()->constrained('phieu_chidinh')->restrictOnDelete();
            $table->timestamps();
            $table->index(['sync_status', 'check_after']);
        });

        Schema::create('national_prescription_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('csytid');
            $table->unsignedBigInteger('order_id')->nullable();
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->string('action', 40);
            $table->unsignedSmallInteger('http_status')->nullable();
            $table->timestamp('created_at');
            $table->index(['csytid', 'id']);
            $table->index(['csytid', 'order_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('national_prescription_logs');
        Schema::dropIfExists('national_prescription_syncs');
        Schema::dropIfExists('national_prescription_doctors');
        Schema::dropIfExists('national_prescription_configs');
        Schema::table('DMC_DUC_DUOC', fn (Blueprint $table) => $table->dropColumn('ma_thuoc_quoc_gia'));
        Schema::table('phieu_chidinh', fn (Blueprint $table) => $table->dropSoftDeletes());
    }
};
