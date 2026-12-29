<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NationalPrescriptionSync extends Model
{
    public const DRAFT = 0;

    public const SENDING = 1;

    public const SENT = 2;

    public const FAILED = 3;

    public const CANCEL_PENDING = 4;

    public const CANCELLED = 5;

    public const CANCEL_FAILED = 6;

    public const UNKNOWN = 7;

    protected $guarded = ['id'];

    protected $hidden = ['payload', 'cancel_reason'];

    protected function casts(): array
    {
        return ['payload' => 'encrypted:array', 'cancel_reason' => 'encrypted',
            'queued_at' => 'datetime', 'synced_at' => 'datetime', 'check_after' => 'datetime'];
    }
}
