<?php

namespace App\Http\Controllers;

use App\Models\KhamBenh;
use App\Models\PhieuThanhToan;
use App\Models\TrangThai;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class XuTriKhamBenhController extends Controller
{
    public function show(Request $request, KhamBenh $exam): JsonResponse
    {
        $this->authorizeVisit($request, $exam);
        $prescriptionNotes = DB::table('phieu_chidinh')->where('khambenh_id', $exam->id)
            ->where('loaiphieu', 'thuoc')->whereNull('deleted_at')->latest('id')->value('loidan');

        return response()->json([
            'type' => $exam->loai_xu_tri,
            'date' => $exam->ngay_hen_kham,
            'notes' => $exam->loi_dan_hen_kham,
            'suggestedNotes' => $prescriptionNotes,
            'minDate' => $exam->thoidiemkham->copy()->timezone('Asia/Ho_Chi_Minh')->toDateString(),
        ])->header('Cache-Control', 'private, no-store');
    }

    public function update(Request $request, KhamBenh $exam): JsonResponse
    {
        $this->authorizeVisit($request, $exam);
        $minDate = $exam->thoidiemkham->copy()->timezone('Asia/Ho_Chi_Minh')->toDateString();
        $data = $request->validate([
            'type' => ['required', Rule::in(['hen_kham', 'cap_toa', 'khac'])],
            'date' => ['nullable', 'required_if:type,hen_kham', 'date_format:Y-m-d', 'after_or_equal:'.$minDate],
            'notes' => ['nullable', 'string', 'max:4000'],
        ], [
            'date.required_if' => 'Vui lòng chọn ngày hẹn khám.',
            'date.date_format' => 'Ngày hẹn khám không hợp lệ.',
            'date.after_or_equal' => 'Ngày hẹn khám không được trước ngày khám.',
        ]);

        $saved = DB::transaction(function () use ($exam, $data) {
            $locked = KhamBenh::lockForUpdate()->findOrFail($exam->id);
            $locked->kiemTraConMo();
            PhieuThanhToan::kiemTraChuaThanhToan($locked->id);
            $closedStatus = $this->statusId('ket_thuc_kham');
            $now = now();
            $schedule = $data['type'] === 'hen_kham';
            $locked->forceFill([
                'loai_xu_tri' => $data['type'],
                'ngay_hen_kham' => $schedule ? $data['date'] : null,
                'loi_dan_hen_kham' => $schedule ? ($data['notes'] ?? null) : null,
                'thoidiem_xu_tri' => $now,
                'ket_thuc_luc' => $now,
                'trangthai_id' => $closedStatus,
            ])->save();

            return $locked->unsetRelation('trangThai');
        }, 3);

        return response()->json(['exam' => $saved->forExam()]);
    }

    public function reopen(Request $request, KhamBenh $exam): JsonResponse
    {
        $this->authorizeVisit($request, $exam);
        $saved = DB::transaction(function () use ($exam) {
            $locked = KhamBenh::lockForUpdate()->findOrFail($exam->id);
            if (! $locked->daKetThuc()) {
                throw ValidationException::withMessages(['exam' => 'Lượt khám chưa kết thúc.']);
            }
            PhieuThanhToan::kiemTraChuaThanhToan($locked->id);
            $locked->forceFill(['ket_thuc_luc' => null, 'trangthai_id' => $this->statusId('dang_kham')])->save();

            return $locked->unsetRelation('trangThai');
        }, 3);

        return response()->json(['exam' => $saved->forExam()]);
    }

    private function statusId(string $code): int
    {
        $id = TrangThai::where('ma_trangthai', $code)->value('id');
        if ($id === null) {
            throw ValidationException::withMessages(['exam' => 'Chưa cấu hình trạng thái '.$code.'.']);
        }

        return (int) $id;
    }

    public function print(Request $request, KhamBenh $exam): Response
    {
        $this->authorizeVisit($request, $exam);
        abort_unless($exam->loai_xu_tri === 'hen_kham' && $exam->ngay_hen_kham, 404);
        $patient = $exam->patient;
        $clinical = $exam->clinicalData();
        $visitDate = $exam->thoidiemkham->copy()->timezone('Asia/Ho_Chi_Minh')->format('d/m/Y');
        $issueDate = CarbonImmutable::parse($exam->thoidiem_xu_tri, config('app.timezone'))->timezone('Asia/Ho_Chi_Minh');
        $facility = DB::table('CSYT')->where('id', $patient->csytid)->value('tencsyt');
        $showDiagnosis = fn ($entry) => trim((string) data_get($entry, 'code').' - '.(string) data_get($entry, 'name'), ' -');

        return response()->view('in.hen-kham', [
            'facility' => $facility,
            'code' => 'HK'.str_pad((string) $exam->id, 6, '0', STR_PAD_LEFT),
            'patient' => $patient->forExam(),
            'birthDate' => $patient->ngaysinh ? CarbonImmutable::parse($patient->ngaysinh)->format('d/m/Y') : '',
            'visitDate' => $visitDate,
            'appointment' => CarbonImmutable::parse($exam->ngay_hen_kham),
            'notes' => $exam->loi_dan_hen_kham,
            'mainDiagnosis' => $clinical['primary'] ? $showDiagnosis($clinical['primary']) : '',
            'otherDiagnoses' => collect($clinical['secondary'])->map($showDiagnosis)->filter()->implode('; '),
            'issueDate' => $issueDate,
            'doctor' => $exam->bacSi?->name,
        ])->header('Cache-Control', 'private, no-store')->header('X-Robots-Tag', 'noindex');
    }

    private function authorizeVisit(Request $request, KhamBenh $exam): void
    {
        abort_unless($exam->patient()->where('csytid', $request->user()->csytid)->exists(), 404);
        abort_unless((int) $exam->nguoi_kham_id === (int) $request->user()->id, 403);
    }
}
