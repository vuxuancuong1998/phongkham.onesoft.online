<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property Carbon|null $token_expires_at
 */
class NationalPrescriptionDoctor extends Model
{
    protected $guarded = ['id'];

    protected $hidden = ['password', 'token'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['password' => 'encrypted', 'token' => 'encrypted', 'token_expires_at' => 'datetime'];
    }
}
