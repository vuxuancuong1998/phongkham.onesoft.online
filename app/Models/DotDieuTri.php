<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DotDieuTri extends Model
{
    public $timestamps = false;

    protected $table = 'dotdieutri';

    protected $fillable = ['maba', 'thoidiembatdau'];

    protected function casts(): array
    {
        return ['thoidiembatdau' => 'datetime'];
    }
}
