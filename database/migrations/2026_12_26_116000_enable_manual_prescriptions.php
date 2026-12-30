<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('chitiet_chidinh_thuoc', function (Blueprint $table) {
            $table->unsignedBigInteger('thuoc_id')->nullable()->change();
        });

        DB::table('CSYT')->select('id')->chunkById(200, function ($clinics) {
            $now = now();
            DB::table('configs')->insertOrIgnore($clinics->map(fn ($clinic) => [
                'csytid' => $clinic->id,
                'ma_cau_hinh' => 'KE_THU_CONG',
                'nhom' => 'Khám bệnh & Chỉ định',
                'ten_cau_hinh' => 'Kê thuốc thủ công',
                'gia_tri' => '0',
                'mo_ta' => '0: kê từ danh mục. 1: nhập tên thuốc và đơn giá trực tiếp.',
                'created_at' => $now,
                'updated_at' => $now,
            ])->all());
        });
    }

    public function down(): void
    {
        if (DB::table('chitiet_chidinh_thuoc')->whereNull('thuoc_id')->exists()) {
            throw new RuntimeException('Có đơn thuốc thủ công. Không thể đổi thuoc_id thành bắt buộc.');
        }

        Schema::table('chitiet_chidinh_thuoc', function (Blueprint $table) {
            $table->unsignedBigInteger('thuoc_id')->nullable(false)->change();
        });
    }
};
