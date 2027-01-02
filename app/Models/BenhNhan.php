<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasOne;

class BenhNhan extends Model
{
    protected $table = 'DMC_BENHNHAN';

    public const GENDERS = [1 => 'Nam', 2 => 'Nữ', 3 => 'Khác'];

    /** @return HasOne<KhamBenh, $this> */
    public function latestExam(): HasOne
    {
        return $this->hasOne(KhamBenh::class, 'benhnhan_id')
            ->ofMany(['id' => 'max'], fn ($query) => $query->whereNotNull('cannang'));
    }

    /** @return array<string, mixed> */
    public function forExam(): array
    {
        return [
            'id' => $this->getKey(),
            'code' => 'BN'.str_pad((string) $this->getKey(), 6, '0', STR_PAD_LEFT),
            'name' => $this->tenbenhnhan,
            'birthDate' => $this->ngaysinh,
            'gender' => self::GENDERS[$this->gioitinhid] ?? '',
            'address' => $this->diachi ?? '',
            'guardian' => $this->tennguoithan ?? '',
            'phone' => $this->sdtbenhnhan ?? '',
            'guardianPhone' => $this->dienthoainguoithan ?? '',
            'weight' => (string) ($this->latestExam->cannang ?? ''),
        ];
    }
}
