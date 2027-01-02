<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NationalPrescriptionConfig extends Model
{
    protected $guarded = ['id'];

    protected $hidden = ['password', 'lookup_key'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['password' => 'encrypted', 'lookup_key' => 'encrypted', 'auto_send' => 'boolean'];
    }
}
