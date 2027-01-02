<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

/**
 * @property Carbon $ngay_lap
 * @property Carbon|null $ngay_duyet
 * @property Carbon|null $ngay_huy
 * @property string $tong_chiphi
 * @property string $miengiam
 * @property string $sotien
 */
class PhieuThanhToan extends Model
{
    protected $table = 'phieu_thanhtoan';

    public $timestamps = false;

    protected $guarded = ['id'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'ngay_lap' => 'datetime', 'ngay_duyet' => 'datetime', 'ngay_huy' => 'datetime',
            'tong_chiphi' => 'decimal:2', 'miengiam' => 'decimal:2', 'sotien' => 'decimal:2',
        ];
    }

    /** @return Builder<PhieuThanhToan> */
    public static function cuaLuotKham(int $examId): Builder
    {
        return self::query()->where('khambenh_id', $examId);
    }

    public static function kiemTraChuaThanhToan(int $examId): void
    {
        if (self::cuaLuotKham($examId)->where('loai', 'THU_TIEN')->whereNull('ngay_huy')->exists()) {
            throw ValidationException::withMessages(['thanhtoan' => 'Lượt khám đã có phiếu thu viện phí. Cần xử lý phiếu thanh toán trước khi thay đổi chi phí.']);
        }
    }

    public function maPhieu(): string
    {
        return 'PT-'.$this->ngay_lap->copy()->timezone('Asia/Ho_Chi_Minh')->year.'-'.str_pad((string) $this->id, 6, '0', STR_PAD_LEFT);
    }
}
