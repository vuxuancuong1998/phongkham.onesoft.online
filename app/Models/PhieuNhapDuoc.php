<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PhieuNhapDuoc extends Model
{
    public const CREATED_AT = 'ngaytao';

    public const UPDATED_AT = null;

    protected $table = 'DUC_PHIEUNHAP';

    protected $fillable = ['csytid', 'nguoi_lap_id', 'khoa_yeucau'];
}
