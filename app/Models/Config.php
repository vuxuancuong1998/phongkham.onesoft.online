<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Config extends Model
{
    protected $fillable = ['csytid', 'ma_cau_hinh', 'nhom', 'ten_cau_hinh', 'gia_tri', 'mo_ta', 'khoa_chinh_sua'];

    protected function casts(): array
    {
        return ['khoa_chinh_sua' => 'boolean'];
    }
}
