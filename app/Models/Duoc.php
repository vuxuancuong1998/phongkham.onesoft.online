<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use LogicException;

/**
 * @property string|null $gia_nhap
 * @property string|null $gia_ban
 * @property string|null $vat_nhap
 */
class Duoc extends Model
{
    public const CREATED_AT = 'ngaytao';

    public const UPDATED_AT = 'ngaycapnhat';

    protected $table = 'DMC_DUC_DUOC';

    protected $fillable = [
        'csytid',
        'mathuoc',
        'tenthuoc',
        'nhom_id',
        'hoatchat',
        'hamluong',
        'duongdung',
        'donvi',
        'cachdung',
        'hangsanxuat',
        'nuocsanxuat',
        'gia_nhap',
        'gia_ban',
        'vat_nhap',
        'barcode',
        'trangthai',
        'gia_dv',
        'gia_bh',
        'gia_nhandan',
        'gia_nuocngoai',
        'nhomthau',
        'goithau',
        'qdthau',
        'ngay_qd',
        'sdk',
    ];

    protected $attributes = ['trangthai' => true];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'gia_nhap' => 'decimal:2',
            'gia_ban' => 'decimal:2',
            'vat_nhap' => 'decimal:2',
            'trangthai' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (Duoc $thuoc): void {
            $vat = $thuoc->getAttributes()['vat_nhap'] ?? null;
            if ($vat !== null && (! is_numeric($vat) || $vat < 0 || $vat > 100)) {
                throw ValidationException::withMessages(['vat_nhap' => 'VAT nhập phải từ 0 đến 100%.']);
            }

            $code = trim((string) $thuoc->mathuoc);
            if ($code !== '') {
                if (Str::length($code) > 40) {
                    throw ValidationException::withMessages(['mathuoc' => 'Mã thuốc không được dài quá 40 ký tự.']);
                }

                $thuoc->mathuoc = $code;

                return;
            }

            if ($thuoc->exists || ! config('duoc.tu_sinh_ma_thuoc')) {
                throw ValidationException::withMessages(['mathuoc' => 'Vui lòng nhập mã thuốc.']);
            }

            $prefix = Str::upper(trim((string) config('duoc.tien_to_ma_thuoc')));
            if (! preg_match('/^[A-Z0-9-]{1,14}$/D', $prefix)) {
                throw new LogicException('DUC_TIEN_TO_MA_THUOC phải có từ 1 đến 14 ký tự chữ, số hoặc dấu gạch ngang.');
            }

            $thuoc->mathuoc = $prefix.Str::ulid();
        });
    }
}
