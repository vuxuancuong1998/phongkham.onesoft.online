<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->integer('csytid')->nullable()->change();
            $table->timestamp('terms_accepted_at')->nullable();
        });
    }

    public function down(): void
    {
        if (DB::table('users')->whereNull('csytid')->exists()) {
            throw new RuntimeException('Không thể hoàn tác khi còn tài khoản chưa được gán cơ sở y tế.');
        }

        Schema::table('users', function (Blueprint $table) {
            $table->integer('csytid')->nullable(false)->change();
            $table->dropColumn('terms_accepted_at');
        });
    }
};
