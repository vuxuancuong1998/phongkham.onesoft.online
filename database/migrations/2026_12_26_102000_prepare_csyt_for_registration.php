<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('CSYT', function (Blueprint $table) {
            $table->string('diachi', 500)->nullable()->change();
        });

        DB::transaction(function () {
            $existingCodes = DB::table('users')->where('csytid', '>', 0)->select('csytid');
            foreach ([
                'DMC_BENHNHAN', 'DMC_MANHOM', 'DMC_DICHVU', 'DMC_DUC_MANHOM',
                'DMC_DUC_DUOC', 'DUC_TONKHO', 'mau_chidinh', 'DUC_PHIEUNHAP', 'DUC_NHATKY',
            ] as $table) {
                $existingCodes->union(DB::table($table)->where('csytid', '>', 0)->select('csytid'));
            }

            // Reserve the identifiers already in use before allocating any new facilities.
            DB::query()->fromSub($existingCodes, 'used')->whereNotIn('csytid', DB::table('CSYT')->select('id'))
                ->chunkById(200, function ($codes) {
                    DB::table('CSYT')->insertOrIgnore($codes->map(fn ($row) => ['id' => $row->csytid])->all());
                }, 'csytid');

            DB::table('users')->whereNull('csytid')->whereNotNull('terms_accepted_at')
                ->whereNotNull('ten_phong_kham')->whereNotNull('dia_chi_phong_kham')->whereNotNull('so_dien_thoai')
                ->chunkById(200, function ($users) {
                    foreach ($users as $user) {
                        $now = now();
                        $facilityId = DB::table('CSYT')->insertGetId([
                            'tencsyt' => $user->ten_phong_kham,
                            'diachi' => $user->dia_chi_phong_kham,
                            'sodienthoai' => $user->so_dien_thoai,
                            'email' => $user->email,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);
                        DB::table('users')->where('id', $user->id)->update(['csytid' => $facilityId]);
                    }
                });
        });
    }

    public function down(): void
    {
        if (DB::table('CSYT')->whereRaw('LENGTH(diachi) > 255')->get(['diachi'])
            ->contains(fn ($row) => mb_strlen($row->diachi) > 255)) {
            throw new RuntimeException('Đang có địa chỉ cơ sở dài hơn 255 ký tự.');
        }

        Schema::table('CSYT', function (Blueprint $table) {
            $table->string('diachi', 255)->nullable()->change();
        });
    }
};
