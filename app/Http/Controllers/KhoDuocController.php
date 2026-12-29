<?php

namespace App\Http\Controllers;

use App\Models\Duoc;
use App\Models\NhatKyDuoc;
use App\Models\PhieuNhapDuoc;
use App\Models\TonKhoDuoc;
use Brick\Math\BigDecimal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class KhoDuocController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $rows = DB::table('DUC_TONKHO as k')
            ->join('DMC_DUC_DUOC as d', function ($join) {
                $join->on('d.csytid', '=', 'k.csytid')->on('d.mathuoc', '=', 'k.MA_THUOC');
            })
            ->join('DMC_DUC_MANHOM as n', 'n.id', '=', 'd.nhom_id')
            ->where('k.csytid', $this->facility($request))->orderBy('k.id')->get(['k.*', 'd.tenthuoc', 'd.hoatchat',
                'd.hamluong', 'd.hangsanxuat', 'd.nuocsanxuat', 'n.tennhom', 'd.donvi', 'd.gia_ban', 'd.barcode', 'd.sdk']);

        return response()->json($rows->map(fn ($row) => [
            'id' => $row->id, 'maThuoc' => $row->MA_THUOC, 'tenThuoc' => $row->tenthuoc,
            'hoatChat' => $row->hoatchat ?? '', 'hamLuong' => $row->hamluong ?? '',
            'hangSanXuat' => $row->hangsanxuat ?? '', 'nuocSanXuat' => $row->nuocsanxuat ?? '',
            'nhomThuoc' => $row->tennhom, 'donVi' => $row->donvi, 'tonKho' => (float) $row->SOLUONG,
            'giaBan' => $row->gia_ban === null ? null : (float) $row->gia_ban,
            'soLo' => $row->SOLO, 'hanDung' => $row->HANDUNG, 'quyCach' => '',
            'maVach' => $row->barcode ?? '', 'soDangKy' => $row->sdk ?? '', 'daKhoa' => ! $row->TRANGTHAI,
        ]));
    }

    public function store(Request $request): JsonResponse
    {
        $facility = $this->facility($request);
        $data = $request->validate([
            'khoa_yeucau' => ['required', 'uuid'],
            'rows' => ['required', 'array', 'min:1', 'max:500'],
            'rows.*.thuoc_id' => ['required', 'integer', 'min:1'],
            'rows.*.soluong' => ['required', 'numeric', 'decimal:0,3', 'between:0.001,999999999999.999'],
            'rows.*.solo' => ['required', 'string', 'max:50'],
            'rows.*.handung' => ['required', 'date_format:Y-m-d'],
        ]);

        $id = DB::transaction(function () use ($request, $facility, $data) {
            $key = $data['khoa_yeucau'];
            DB::table('DUC_PHIEUNHAP')->upsert([[
                'csytid' => $facility, 'nguoi_lap_id' => $request->user()->id,
                'khoa_yeucau' => $key, 'ngaytao' => now(),
            ]], ['khoa_yeucau'], ['khoa_yeucau']);
            $receipt = PhieuNhapDuoc::where('khoa_yeucau', $key)->lockForUpdate()->firstOrFail();
            abort_unless((int) $receipt->csytid === $facility && (int) $receipt->nguoi_lap_id === (int) $request->user()->id, 404);

            $existing = DB::table('DUC_CHITIET_PHIEUNHAP')->where('phieu_id', $receipt->id)->orderBy('id')->get();
            if ($existing->isNotEmpty()) {
                abort_if($existing->count() !== count($data['rows']), 409, 'Mã yêu cầu đã được dùng cho phiếu khác.');
                foreach ($data['rows'] as $index => $line) {
                    $saved = $existing[$index];
                    abort_if((int) $saved->thuoc_id !== (int) $line['thuoc_id']
                        || $saved->solo !== $line['solo'] || $saved->handung !== $line['handung']
                        || ! BigDecimal::of((string) $saved->soluong)->isEqualTo((string) $line['soluong']),
                        409, 'Mã yêu cầu đã được dùng cho phiếu khác.');
                }

                return $receipt->id;
            }

            $drugs = Duoc::where('csytid', $facility)->whereIn('id', array_column($data['rows'], 'thuoc_id'))
                ->where('trangthai', true)->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            foreach ($data['rows'] as $index => $line) {
                $drug = $drugs->get($line['thuoc_id']);
                $prefix = 'Dòng '.($index + 1).': ';
                if (! $drug) {
                    throw ValidationException::withMessages(["rows.$index.thuoc_id" => $prefix.'Thuốc không còn khả dụng.']);
                }
                $batch = TonKhoDuoc::where('csytid', $facility)->where('MA_THUOC', $drug->mathuoc)
                    ->where('SOLO', $line['solo'])->lockForUpdate()->first();
                if ($batch && (! $batch->TRANGTHAI || $batch->HANDUNG !== $line['handung'])) {
                    throw ValidationException::withMessages(["rows.$index.solo" => $prefix.'Lô đã khóa hoặc hạn dùng khác với lô hiện có.']);
                }
                $batch ??= new TonKhoDuoc([
                    'csytid' => $facility, 'MA_THUOC' => $drug->mathuoc, 'SOLO' => $line['solo'],
                    'HANDUNG' => $line['handung'], 'TRANGTHAI' => true,
                ]);
                $quantity = BigDecimal::of((string) ($batch->SOLUONG ?? 0))->plus((string) $line['soluong']);
                if ($quantity->isGreaterThan('999999999999.999')) {
                    throw ValidationException::withMessages(["rows.$index.soluong" => $prefix.'Tổng lượng tồn vượt giới hạn.']);
                }
                $batch->SOLUONG = (string) $quantity;
                $batch->save();

                DB::table('DUC_CHITIET_PHIEUNHAP')->insert([
                    'phieu_id' => $receipt->id, 'thuoc_id' => $drug->id, 'tonkho_id' => $batch->id,
                    'mathuoc' => $drug->mathuoc, 'solo' => $line['solo'], 'handung' => $line['handung'],
                    'soluong' => $line['soluong'], 'gia_nhap' => $drug->gia_nhap,
                ]);
            }
            NhatKyDuoc::ghi($request->user(), 'kho', (string) $receipt->id, 'Nhập kho', count($data['rows']).' dòng thuốc');

            return $receipt->id;
        }, 3);

        return response()->json(['id' => $id]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $facility = $this->facility($request);
        $quantityRules = ['required', 'numeric', 'decimal:0,3', 'between:0,999999999999.999'];
        $data = $request->validate(['soluong' => $quantityRules, 'ton_hien_tai' => $quantityRules, 'lydo' => ['required', 'string', 'max:500']]);
        DB::transaction(function () use ($request, $id, $facility, $data) {
            $batch = TonKhoDuoc::where('csytid', $facility)->lockForUpdate()->findOrFail($id);
            if (! $batch->TRANGTHAI || ! BigDecimal::of($batch->SOLUONG)->isEqualTo((string) $data['ton_hien_tai'])) {
                throw ValidationException::withMessages(['soluong' => 'Lô đã khóa hoặc tồn kho đã thay đổi. Hãy tải lại danh sách.']);
            }
            $previous = $batch->SOLUONG;
            $batch->update(['SOLUONG' => $data['soluong']]);
            NhatKyDuoc::ghi($request->user(), 'kho', (string) $id, 'Chỉnh tồn', "$previous → {$batch->SOLUONG}. {$data['lydo']}");
        }, 3);

        return response()->json(['id' => $id]);
    }

    public function trangThai(Request $request, int $id): JsonResponse
    {
        $facility = $this->facility($request);
        $data = $request->validate(['da_khoa' => ['required', 'boolean']]);
        DB::transaction(function () use ($request, $id, $facility, $data) {
            $batch = TonKhoDuoc::where('csytid', $facility)->lockForUpdate()->findOrFail($id);
            $batch->TRANGTHAI = ! $data['da_khoa'];
            if ($batch->isDirty('TRANGTHAI')) {
                $batch->save();
                NhatKyDuoc::ghi($request->user(), 'kho', (string) $id, $data['da_khoa'] ? 'Khóa lô' : 'Mở khóa lô', $batch->SOLO);
            }
        }, 3);

        return response()->json(['id' => $id]);
    }

    private function facility(Request $request): int
    {
        abort_unless($request->user()->csytid > 0, 403);

        return (int) $request->user()->csytid;
    }
}
