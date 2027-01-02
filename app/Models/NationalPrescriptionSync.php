<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property array<string, mixed> $payload
 * @property Carbon|null $queued_at
 * @property Carbon|null $synced_at
 * @property Carbon|null $check_after
 */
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

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['payload' => 'encrypted:array', 'cancel_reason' => 'encrypted',
            'queued_at' => 'datetime', 'synced_at' => 'datetime', 'check_after' => 'datetime'];
    }
}
