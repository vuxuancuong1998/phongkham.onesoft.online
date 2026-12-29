<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NationalPrescriptionDoctor extends Model
{
    protected $guarded = ['id'];

    protected $hidden = ['password', 'token'];

    protected function casts(): array
    {
        return ['password' => 'encrypted', 'token' => 'encrypted', 'token_expires_at' => 'datetime'];
    }
}
