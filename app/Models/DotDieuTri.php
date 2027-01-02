<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property Carbon $thoidiembatdau
 */
class DotDieuTri extends Model
{
    public $timestamps = false;

    protected $table = 'dotdieutri';

    protected $fillable = ['maba', 'thoidiembatdau'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['thoidiembatdau' => 'datetime'];
    }
}
