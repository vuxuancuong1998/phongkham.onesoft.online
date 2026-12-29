<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DonBanDuoc extends Model
{
    public $timestamps = false;

    protected $table = 'DUC_DONBAN';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['ngayban' => 'datetime', 'ngayhuy' => 'datetime', 'thanh_tien' => 'decimal:2'];
    }

    public function maDon(): string
    {
        return 'HD'.str_pad((string) $this->id, 5, '0', STR_PAD_LEFT);
    }
}
