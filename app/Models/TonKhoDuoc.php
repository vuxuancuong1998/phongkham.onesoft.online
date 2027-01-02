<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * @property string $SOLUONG
 */
class TonKhoDuoc extends Model
{
    public const CREATED_AT = 'ngaytao';

    public const UPDATED_AT = 'ngaycapnhat';

    protected $table = 'DUC_TONKHO';

    protected $fillable = ['csytid', 'MA_THUOC', 'SOLUONG', 'SOLO', 'HANDUNG', 'TRANGTHAI'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['SOLUONG' => 'decimal:3', 'TRANGTHAI' => 'boolean'];
    }
}
