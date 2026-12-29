<?php

namespace App\Services;

use App\Models\KhamBenh;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DanhMucCongKham
{
    public const MA_NHOM = 'KB';

    public static function query(mixed $facility): Builder
    {
        return DB::table('DMC_DICHVU as dv')
            ->join('DMC_MANHOM as nhom', fn ($join) => $join->on('nhom.id', '=', 'dv.nhom_id')->on('nhom.csytid', '=', 'dv.csytid'))
            ->where('dv.csytid', $facility)->where('dv.trangthai', true)->where('nhom.manhom', self::MA_NHOM)
            ->select(['dv.id', 'dv.tendichvu', 'dv.gia'])->orderBy('dv.id');
    }

    public static function apply(KhamBenh $exam, mixed $facility, ?int $selected): void
    {
        if ($exam->exists && ($selected === null || $selected === (int) $exam->cong_kham_id)) {
            return;
        }

        $query = self::query($facility);
        $fee = $selected !== null ? $query->where('dv.id', $selected)->first() : $query->first();
        if (! $fee) {
            if ($selected !== null) {
                throw ValidationException::withMessages(['congKhamId' => 'Công khám không còn hoạt động hoặc không thuộc cơ sở y tế.']);
            }

            return;
        }

        if ($exam->exists && DB::table('chitiet_chidinh_dichvu as ct')
            ->join('phieu_chidinh as p', 'p.id', '=', 'ct.phieu_id')
            ->where('p.khambenh_id', $exam->getKey())->whereNull('p.deleted_at')->where('ct.dichvu_id', $fee->id)->exists()) {
            throw ValidationException::withMessages(['congKhamId' => 'Công khám này đã có trong phiếu chỉ định của lượt khám.']);
        }

        $exam->forceFill(['cong_kham_id' => $fee->id, 'ten_cong_kham' => $fee->tendichvu, 'gia_cong_kham' => $fee->gia]);
    }
}
