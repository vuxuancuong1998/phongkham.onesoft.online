<?php

namespace App\Http\Controllers;

use App\Models\BenhNhan;
use App\Models\KhamBenh;
use App\Models\PhieuThanhToan;
use App\Services\DanhMucCongKham;
use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class KhamBenhController extends Controller
{
    public function examFees(Request $request): JsonResponse
    {
        return response()->json(DanhMucCongKham::query($request->user()->getAttribute('csytid'))->get());
    }

    public function loadPatient(Request $request, BenhNhan $patient): JsonResponse
    {
        $filters = $request->validate(['luot_kham_id' => ['nullable', 'integer', 'min:1']]);
        $facilityId = $request->user()->getAttribute('csytid');
        abort_unless(BenhNhan::where('csytid', $facilityId)->whereKey($patient->getKey())->exists(), 404);

        $visits = KhamBenh::where('benhnhan_id', $patient->getKey())->with(['trangThai', 'dotDieuTri']);
        $exam = isset($filters['luot_kham_id'])
            ? $visits->findOrFail((int) $filters['luot_kham_id'])
            : $visits->orderByDesc('thoidiemkham')->orderByDesc('id')->first();

        return $this->patientRecord($request, $patient, $exam);
    }

    public function activeRecord(Request $request, KhamBenh $exam): JsonResponse
    {
        $patient = $exam->patient()->where('csytid', $request->user()->csytid)->firstOrFail();

        return $this->patientRecord($request, $patient, $exam);
    }

    private function patientRecord(Request $request, BenhNhan $patient, ?KhamBenh $exam): JsonResponse
    {
        $editable = $exam && (int) $exam->nguoi_kham_id === (int) $request->user()->getAuthIdentifier();

        return response()->json([
            'patient' => $patient->forExam(),
            'exam' => $exam ? $exam->forExam() : null,
            'requestKey' => $editable ? $exam->khoa_yeucau : null,
        ] + ($exam?->clinicalData() ?? ['fields' => (object) [], 'primary' => null, 'secondary' => []]))
            ->header('Cache-Control', 'no-store');
    }

    public function patientHistory(Request $request, BenhNhan $patient): JsonResponse
    {
        $facilityId = $request->user()->getAttribute('csytid');
        abort_unless(BenhNhan::where('csytid', $facilityId)->whereKey($patient->getKey())->exists(), 404);

        $history = KhamBenh::query()
            ->where('benhnhan_id', $patient->getKey())
            ->with(['trangThai', 'dotDieuTri'])
            ->orderByDesc('thoidiemkham')
            ->orderByDesc('id')
            ->paginate(10, ['id', 'thoidiemkham', 'trangthai_id', 'cong_kham_id', 'ten_cong_kham', 'gia_cong_kham',
                'loai_xu_tri', 'ngay_hen_kham', 'loi_dan_hen_kham', 'ket_thuc_luc'])
            ->through(fn (KhamBenh $exam) => $exam->forExam());

        return response()->json($history)->header('Cache-Control', 'no-store');
    }

    public function historyDetail(Request $request, BenhNhan $patient, KhamBenh $exam): Response
    {
        abort_unless((int) $patient->csytid === (int) $request->user()->csytid
            && (int) $exam->benhnhan_id === (int) $patient->id, 404);

        $response = Inertia::render('his/exam-history-detail', [
            'patient' => array_intersect_key($patient->forExam(), array_flip(['id', 'code', 'name', 'birthDate'])),
            'visit' => $exam->forExam(),
        ])->toResponse($request);
        $response->headers->set('Cache-Control', 'private, no-store');
        $response->headers->set('X-Robots-Tag', 'noindex');

        return $response;
    }

    public function listPatients(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'ngay_kham' => ['nullable', 'date_format:Y-m-d'],
            'tu_ngay' => ['nullable', 'required_with:den_ngay', 'date_format:Y-m-d'],
            'den_ngay' => ['nullable', 'required_with:tu_ngay', 'date_format:Y-m-d', 'after_or_equal:tu_ngay'],
            'tat_ca_ngay' => ['sometimes', 'boolean'],
            'trangthai_id' => ['nullable', 'integer', Rule::exists('trangthai', 'id')],
        ], [
            'tu_ngay.required_with' => 'Vui lòng chọn từ ngày.',
            'den_ngay.required_with' => 'Vui lòng chọn đến ngày.',
            'den_ngay.after_or_equal' => 'Đến ngày phải bằng hoặc sau từ ngày.',
        ]);
        $facilityId = $request->user()->getAttribute('csytid');
        $allDates = $request->boolean('tat_ca_ngay');
        $latestVisits = DB::table('khambenh')
            ->whereIn('benhnhan_id', BenhNhan::where('csytid', $facilityId)->select('id'))
            ->selectRaw('benhnhan_id, MAX(id) as luot_id')
            ->groupBy('benhnhan_id');
        if (! $allDates) {
            $defaultDate = $filters['ngay_kham'] ?? now('Asia/Ho_Chi_Minh')->toDateString();
            $start = CarbonImmutable::parse($filters['tu_ngay'] ?? $defaultDate, 'Asia/Ho_Chi_Minh')->startOfDay();
            $end = CarbonImmutable::parse($filters['den_ngay'] ?? $defaultDate, 'Asia/Ho_Chi_Minh')->startOfDay()->addDay();
            $latestVisits->where('thoidiemkham', '>=', $start->setTimezone(config('app.timezone')))
                ->where('thoidiemkham', '<', $end->setTimezone(config('app.timezone')));
        }

        $patients = BenhNhan::query()
            ->where('DMC_BENHNHAN.csytid', $facilityId)
            ->with('latestExam')
            ->leftJoinSub($latestVisits, 'luot_gannhat', 'luot_gannhat.benhnhan_id', '=', 'DMC_BENHNHAN.id')
            ->leftJoin('khambenh as luot', 'luot.id', '=', 'luot_gannhat.luot_id')
            ->leftJoin('dotdieutri', 'dotdieutri.khambenh_id', '=', 'luot.id')
            ->leftJoin('trangthai', 'trangthai.id', '=', 'luot.trangthai_id')
            ->when(! $allDates, fn ($query) => $query->whereNotNull('luot.id'))
            ->when(isset($filters['trangthai_id']), fn ($query) => $query->where('luot.trangthai_id', $filters['trangthai_id']))
            ->orderByDesc('DMC_BENHNHAN.id')
            ->paginate(20, ['DMC_BENHNHAN.*', 'luot.id as luot_kham_id', 'luot.thoidiemkham as ngay_kham', 'luot.trangthai_id', 'trangthai.ten_trangthai', 'dotdieutri.maba'])
            ->through(fn (BenhNhan $patient) => $patient->forExam() + [
                'examId' => $patient->getAttribute('luot_kham_id'),
                'examDate' => $patient->getAttribute('ngay_kham') === null ? null
                    : CarbonImmutable::parse($patient->getAttribute('ngay_kham'), config('app.timezone'))->toISOString(),
                'examStatusId' => $patient->getAttribute('trangthai_id'),
                'examStatus' => $patient->getAttribute('ten_trangthai'),
                'medicalRecordCode' => $patient->getAttribute('maba'),
            ]);

        return response()->json($patients->toArray() + [
            'trangthai' => DB::table('trangthai')->orderBy('id')->get(['id', 'ten_trangthai']),
        ])->header('Cache-Control', 'no-store');
    }

    public function searchPatients(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'name' => ['nullable', 'string', 'max:150'],
            'address' => ['nullable', 'string', 'max:255'],
            'weight' => ['nullable', 'numeric', 'between:0.1,99999.9'],
        ]);

        if (! array_filter($filters, fn ($value) => $value !== null && $value !== '')) {
            return response()->json([]);
        }

        $patients = BenhNhan::query()
            ->where('csytid', $request->user()->getAttribute('csytid'))
            ->with('latestExam')
            ->where(function ($query) use ($filters) {
                if (isset($filters['name'])) {
                    $query->orWhereLike('tenbenhnhan', '%'.$filters['name'].'%');
                }
                if (isset($filters['address'])) {
                    $query->orWhereLike('diachi', '%'.$filters['address'].'%');
                }
                if (isset($filters['weight'])) {
                    $query->orWhereHas('latestExam', fn ($exam) => $exam->where('cannang', $filters['weight']));
                }
            })
            ->orderBy('tenbenhnhan')->orderBy('id')->limit(20)->get()
            ->map(fn (BenhNhan $patient) => $patient->forExam());

        return response()->json($patients)->header('Cache-Control', 'no-store');
    }

    public function searchIcd(Request $request): JsonResponse
    {
        $term = $request->validate(['q' => ['nullable', 'string', 'max:100']])['q'] ?? '';
        if ($term === '') {
            return response()->json([]);
        }

        $results = DB::table('DMC_ICD')
            ->whereNotNull('maicd10')->where('maicd10', '<>', '')
            ->whereNotNull('tenicd10')->where('tenicd10', '<>', '')
            ->where(fn ($query) => $query->whereLike('maicd10', '%'.$term.'%')->orWhereLike('tenicd10', '%'.$term.'%'))
            ->orderBy('maicd10')->orderBy('id')->limit(20)
            ->get(['id', 'maicd10 as code', 'tenicd10 as name']);

        return response()->json($results);
    }

    public function start(Request $request): JsonResponse
    {
        $facilityId = $request->user()->getAttribute('csytid');
        $data = $request->validate([
            'requestKey' => ['required', 'uuid'],
            'id' => ['nullable', 'integer', Rule::exists('DMC_BENHNHAN', 'id')->where('csytid', $facilityId)],
            'name' => ['required', 'string', 'max:150'],
            'birthDate' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.now('Asia/Ho_Chi_Minh')->toDateString()],
            'gender' => ['required', Rule::in(BenhNhan::GENDERS)],
            'address' => ['nullable', 'string', 'max:255'],
            'guardian' => ['nullable', 'string', 'max:150'],
            'phone' => ['nullable', 'string', 'max:20'],
            'guardianPhone' => ['nullable', 'string', 'max:20'],
            'congKhamId' => ['nullable', 'integer', 'min:1'],
        ]);
        $userId = $request->user()->getAuthIdentifier();

        $save = function () use ($data, $userId, $facilityId) {
            $exam = KhamBenh::where('khoa_yeucau', $data['requestKey'])->lockForUpdate()->first();
            if ($exam) {
                abort_unless((int) $exam->nguoi_kham_id === (int) $userId, 403);
                if (isset($data['id']) && (int) $data['id'] !== (int) $exam->benhnhan_id) {
                    throw ValidationException::withMessages(['id' => 'Lượt khám đã thuộc hồ sơ khác.']);
                }
                $exam->kiemTraConMo();
                $patient = BenhNhan::where('csytid', $facilityId)->lockForUpdate()->findOrFail($exam->benhnhan_id);
            } else {
                $patient = isset($data['id'])
                    ? BenhNhan::where('csytid', $facilityId)->lockForUpdate()->findOrFail((int) $data['id'])
                    : new BenhNhan;
            }

            $patient->forceFill([
                'tenbenhnhan' => $data['name'],
                'ngaysinh' => $data['birthDate'],
                'namsinh' => (int) substr($data['birthDate'], 0, 4),
                'gioitinhid' => array_search($data['gender'], BenhNhan::GENDERS, true),
                'diachi' => $data['address'] ?? null,
                'tennguoithan' => $data['guardian'] ?? null,
                'sdtbenhnhan' => $data['phone'] ?? null,
                'dienthoainguoithan' => $data['guardianPhone'] ?? null,
                'csytid' => $facilityId,
            ])->save();

            $selectedFee = isset($data['congKhamId']) ? (int) $data['congKhamId'] : null;
            if ($exam) {
                DanhMucCongKham::apply($exam, $facilityId, $selectedFee);
                if ($exam->isDirty(['cong_kham_id', 'gia_cong_kham', 'ten_cong_kham'])) {
                    PhieuThanhToan::kiemTraChuaThanhToan($exam->id);
                }
                if ($exam->isDirty()) {
                    $exam->save();
                }
            } else {
                $exam = $this->createVisit($patient, (int) $userId, $data['requestKey'], $selectedFee);
            }

            return ['patient' => $patient->forExam(), 'exam' => $exam->forExam()];
        };

        return response()->json($this->visitTransaction($data['requestKey'], $save))->header('Cache-Control', 'no-store');
    }

    public function newVisit(Request $request, BenhNhan $patient): JsonResponse
    {
        $key = $request->validate(['requestKey' => ['required', 'uuid']])['requestKey'];
        $facilityId = $request->user()->getAttribute('csytid');
        $userId = (int) $request->user()->getAuthIdentifier();

        $result = $this->visitTransaction($key, function () use ($patient, $facilityId, $userId, $key) {
            $exam = KhamBenh::where('khoa_yeucau', $key)->lockForUpdate()->first();
            $patient = BenhNhan::where('csytid', $facilityId)->lockForUpdate()->findOrFail($patient->id);
            if ($exam) {
                abort_unless((int) $exam->nguoi_kham_id === $userId, 403);
                if ((int) $exam->benhnhan_id !== (int) $patient->getKey()) {
                    throw ValidationException::withMessages(['requestKey' => 'Lượt khám đã thuộc hồ sơ khác.']);
                }
            }
            $exam ??= $this->createVisit($patient, $userId, $key);

            return ['patient' => $patient->forExam(), 'exam' => $exam->forExam()];
        });

        return response()->json($result)->header('Cache-Control', 'no-store');
    }

    private function createVisit(BenhNhan $patient, int $userId, string $key, ?int $selectedFee = null): KhamBenh
    {
        $exam = new KhamBenh;
        $exam->forceFill([
            'khoa_yeucau' => $key,
            'benhnhan_id' => $patient->getKey(),
            'nguoi_kham_id' => $userId,
            'thoidiemkham' => now(),
            'trangthai_id' => KhamBenh::CHO_KHAM,
        ]);
        DanhMucCongKham::apply($exam, $patient->csytid, $selectedFee);
        $exam->save();
        $exam->setRelation('dotDieuTri', $exam->dotDieuTri()->create([
            'maba' => 'BA'.str_pad((string) $exam->getKey(), 6, '0', STR_PAD_LEFT),
            'thoidiembatdau' => $exam->thoidiemkham,
        ]));

        return $exam;
    }

    /**
     * @param  Closure(): array<string, mixed>  $callback
     * @return array<string, mixed>
     */
    private function visitTransaction(string $key, Closure $callback): array
    {
        try {
            return DB::transaction($callback, 3);
        } catch (UniqueConstraintViolationException $exception) {
            if (! KhamBenh::where('khoa_yeucau', $key)->exists()) {
                throw $exception;
            }

            return DB::transaction($callback, 3);
        }
    }

    public function update(Request $request, KhamBenh $exam): JsonResponse
    {
        abort_unless((int) $exam->nguoi_kham_id === (int) $request->user()->getAuthIdentifier(), 403);

        $icd = Rule::exists('DMC_ICD', 'id')->where(fn ($query) => $query
            ->whereNotNull('maicd10')->where('maicd10', '<>', '')
            ->whereNotNull('tenicd10')->where('tenicd10', '<>', ''));
        $notes = ['symptoms', 'disease_stage', 'illness_history', 'personal_history', 'family_history',
            'general_exam', 'system_exam', 'initial_diagnosis', 'diagnosis_note', 'notes', 'test_results', 'management_plan'];
        $rules = array_fill_keys($notes, ['nullable', 'string', 'max:10000']);
        $data = $request->validate($rules + [
            'pulse' => ['nullable', 'integer', 'between:0,65535'],
            'temperature' => ['nullable', 'numeric', 'decimal:0,1', 'between:0,999.9'],
            'systolic' => ['nullable', 'integer', 'between:0,65535'],
            'diastolic' => ['nullable', 'integer', 'between:0,65535'],
            'respiratory_rate' => ['nullable', 'integer', 'between:0,65535'],
            'spo2' => ['nullable', 'integer', 'between:0,100'],
            'weight' => ['nullable', 'numeric', 'decimal:0,1', 'between:0.1,99999.9'],
            'height' => ['nullable', 'numeric', 'decimal:0,1', 'between:0.1,99999.9'],
            'primary_icd_id' => ['nullable', 'integer', $icd],
            'secondary_icd_ids' => ['present', 'array', 'max:12'],
            'secondary_icd_ids.*' => ['required', 'integer', 'distinct', $icd],
        ]);

        $secondaryIds = array_map('intval', $data['secondary_icd_ids']);
        if (isset($data['primary_icd_id']) && in_array((int) $data['primary_icd_id'], $secondaryIds, true)) {
            throw ValidationException::withMessages(['secondary_icd_ids' => 'Chẩn đoán chính không được trùng chẩn đoán kèm theo.']);
        }

        $saved = DB::transaction(function () use ($exam, $data, $secondaryIds) {
            $catalog = DB::table('DMC_ICD')->whereIn('id', $secondaryIds)
                ->get(['id', 'maicd10 as code', 'tenicd10 as name'])->keyBy('id');
            if ($catalog->count() !== count($secondaryIds)) {
                throw ValidationException::withMessages(['secondary_icd_ids' => 'Danh mục ICD vừa thay đổi. Vui lòng chọn lại chẩn đoán.']);
            }
            $attributes = ['chandoan_kemtheo' => array_map(fn ($id) => $catalog[$id], $secondaryIds)];
            foreach (array_intersect_key($data, KhamBenh::CLINICAL_COLUMNS) as $field => $value) {
                $attributes[KhamBenh::CLINICAL_COLUMNS[$field]] = $value;
            }
            $lockedExam = KhamBenh::lockForUpdate()->findOrFail($exam->id);
            $lockedExam->kiemTraConMo();
            if ((int) $lockedExam->trangthai_id === KhamBenh::CHO_KHAM) {
                $attributes['trangthai_id'] = KhamBenh::DANG_KHAM;
            }
            $lockedExam->forceFill($attributes)->save();

            return $lockedExam->unsetRelation('trangThai');
        });

        return response()->json($saved->forExam());
    }
}
