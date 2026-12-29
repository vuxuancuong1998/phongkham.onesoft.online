<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('khambenh', fn (Blueprint $table) => $table->timestamp('ket_thuc_luc')->nullable());

        DB::transaction(function () {
            DB::table('trangthai')->insertOrIgnore(['ma_trangthai' => 'ket_thuc_kham', 'ten_trangthai' => 'Kết thúc khám']);
            $closed = DB::table('trangthai')->where('ma_trangthai', 'ket_thuc_kham')->value('id');
            $earlier = DB::table('trangthai')->whereIn('ma_trangthai', ['cho_kham', 'dang_kham', 'da_kham'])->pluck('id');
            DB::table('khambenh')->whereIn('trangthai_id', $earlier)->whereNotNull('thoidiem_xu_tri')
                ->update(['ket_thuc_luc' => DB::raw('thoidiem_xu_tri'), 'trangthai_id' => $closed]);

            $payment = DB::table('trangthai')->whereIn('ma_trangthai', ['VP_01', 'VP_02'])->pluck('id');
            DB::table('khambenh')->whereIn('trangthai_id', $payment)->whereNotNull('thoidiem_xu_tri')
                ->update(['ket_thuc_luc' => DB::raw('thoidiem_xu_tri')]);
        });
    }

    public function down(): void
    {
        $closed = DB::table('trangthai')->where('ma_trangthai', 'ket_thuc_kham')->value('id');
        $previous = DB::table('trangthai')->where('ma_trangthai', 'da_kham')->value('id');
        if ($closed !== null && $previous !== null) {
            DB::table('khambenh')->where('trangthai_id', $closed)->update(['trangthai_id' => $previous]);
        }

        Schema::table('khambenh', fn (Blueprint $table) => $table->dropColumn('ket_thuc_luc'));
    }
};
