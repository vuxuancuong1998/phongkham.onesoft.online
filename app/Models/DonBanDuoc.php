<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property Carbon|null $ngayban
 * @property Carbon|null $ngayhuy
 * @property string|null $thanh_tien
 */
class DonBanDuoc extends Model
{
    public $timestamps = false;

    protected $table = 'DUC_DONBAN';

    protected $guarded = ['id'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['ngayban' => 'datetime', 'ngayhuy' => 'datetime', 'thanh_tien' => 'decimal:2'];
    }

    public function maDon(): string
    {
        return 'HD'.str_pad((string) $this->id, 5, '0', STR_PAD_LEFT);
    }
}
