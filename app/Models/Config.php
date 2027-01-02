<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Config extends Model
{
    public const MANUAL_PRESCRIPTION = 'KE_THU_CONG';

    protected $fillable = ['csytid', 'ma_cau_hinh', 'nhom', 'ten_cau_hinh', 'gia_tri', 'mo_ta', 'khoa_chinh_sua'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['khoa_chinh_sua' => 'boolean'];
    }

    public static function usesManualPrescription(int $facility): bool
    {
        return (string) static::query()->where('csytid', $facility)
            ->where('ma_cau_hinh', self::MANUAL_PRESCRIPTION)->value('gia_tri') === '1';
    }

    public static function initializeManualPrescription(int $facility): void
    {
        static::query()->firstOrCreate(['csytid' => $facility, 'ma_cau_hinh' => self::MANUAL_PRESCRIPTION], [
            'nhom' => 'Khám bệnh & Chỉ định',
            'ten_cau_hinh' => 'Kê thuốc thủ công',
            'gia_tri' => '0',
            'mo_ta' => '0: kê từ danh mục. 1: nhập tên thuốc và đơn giá trực tiếp.',
        ]);
    }
}
