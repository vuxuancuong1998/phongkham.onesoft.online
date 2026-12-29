<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class KhamBenh extends Model
{
    public const CREATED_AT = 'ngaytao';

    public const UPDATED_AT = 'ngaycapnhat';

    public const CHO_KHAM = 1;

    public const DANG_KHAM = 2;

    public const CLINICAL_COLUMNS = [
        'symptoms' => 'trieuchung', 'disease_stage' => 'giaidoanbenh', 'illness_history' => 'quatrinhbenhly',
        'personal_history' => 'tiensubanthan', 'family_history' => 'tiensugiadinh', 'pulse' => 'mach',
        'temperature' => 'nhietdo', 'systolic' => 'huyetap_tamthu', 'diastolic' => 'huyetap_tamtruong',
        'respiratory_rate' => 'nhiptho', 'spo2' => 'spo2', 'weight' => 'cannang', 'height' => 'chieucao',
        'general_exam' => 'khamtoanthan', 'system_exam' => 'khambophan', 'initial_diagnosis' => 'chandoanbandau',
        'primary_icd_id' => 'icd_chinh_id', 'diagnosis_note' => 'ghichu_chandoan', 'notes' => 'ghichu',
        'test_results' => 'ketqua_canlamsang', 'management_plan' => 'huongxuly',
    ];

    protected $table = 'khambenh';

    protected function casts(): array
    {
        return [
            'thoidiemkham' => 'datetime',
            'chandoan_kemtheo' => 'array',
            'gia_cong_kham' => 'decimal:2',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(BenhNhan::class, 'benhnhan_id');
    }

    public function trangThai(): BelongsTo
    {
        return $this->belongsTo(TrangThai::class, 'trangthai_id');
    }

    public function bacSi(): BelongsTo
    {
        return $this->belongsTo(User::class, 'nguoi_kham_id');
    }

    public function dotDieuTri(): HasOne
    {
        return $this->hasOne(DotDieuTri::class, 'khambenh_id');
    }

    public function forExam(): array
    {
        return [
            'id' => $this->getKey(),
            'startedAt' => $this->thoidiemkham->toISOString(),
            'statusId' => $this->trangthai_id,
            'statusName' => $this->trangThai?->ten_trangthai,
            'closed' => $this->daKetThuc(),
            'disposition' => match ($this->loai_xu_tri) {
                'hen_kham' => 'Hẹn khám',
                'cap_toa' => 'Cấp toa cho về',
                'khac' => 'Khác',
                default => null,
            },
            'appointmentDate' => $this->ngay_hen_kham,
            'appointmentNotes' => $this->loi_dan_hen_kham,
            'medicalRecordCode' => $this->dotDieuTri?->maba,
            'examFee' => $this->cong_kham_id === null ? null : [
                'id' => $this->cong_kham_id,
                'tendichvu' => $this->ten_cong_kham,
                'gia' => (string) $this->gia_cong_kham,
            ],
        ];
    }

    public function daKetThuc(): bool
    {
        return $this->ket_thuc_luc !== null || in_array($this->trangThai?->ma_trangthai, ['da_kham', 'ket_thuc_kham'], true);
    }

    public function kiemTraConMo(): void
    {
        if ($this->daKetThuc()) {
            throw ValidationException::withMessages(['exam' => 'Lượt khám đã kết thúc. Hãy mở lại bệnh án trước khi chỉnh sửa.']);
        }
        if ($this->trangThai?->ma_trangthai === 'da_huy') {
            throw ValidationException::withMessages(['exam' => 'Lượt khám đã hủy.']);
        }
    }

    public function clinicalData(): array
    {
        return [
            'fields' => array_map(fn ($column) => $this->getAttribute($column), self::CLINICAL_COLUMNS),
            'primary' => $this->icd_chinh_id ? DB::table('DMC_ICD')->where('id', $this->icd_chinh_id)
                ->first(['id', 'maicd10 as code', 'tenicd10 as name']) : null,
            'secondary' => $this->chandoan_kemtheo ?? [],
        ];
    }
}
