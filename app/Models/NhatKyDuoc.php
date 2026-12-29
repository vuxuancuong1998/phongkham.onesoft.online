<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class NhatKyDuoc extends Model
{
    public const CREATED_AT = 'thoigian';

    public const UPDATED_AT = null;

    protected $table = 'DUC_NHATKY';

    protected $fillable = ['csytid', 'loai', 'madoituong', 'nguoithuchien', 'hanhdong', 'chitiet'];

    public static function ghi(User $user, string $loai, string $ma, string $hanhdong, string $chitiet): void
    {
        self::create([
            'csytid' => $user->getAttribute('csytid'),
            'loai' => $loai,
            'madoituong' => $ma,
            'nguoithuchien' => $user->name,
            'hanhdong' => $hanhdong,
            'chitiet' => $chitiet,
        ]);
    }
}
