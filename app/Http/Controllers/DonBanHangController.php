<?php

namespace App\Http\Controllers;

use App\Models\DonBanDuoc;
use App\Models\Duoc;
use App\Models\NhatKyDuoc;
use App\Models\TonKhoDuoc;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class DonBanHangController extends Controller
{
    private const STORES = ['Nhà thuốc Phòng khám', 'Kho cấp phát ngoại trú'];

    private const COUNTERS = ['Quầy thu 01', 'Quầy thu 02'];

    private const PAYMENT_METHODS = ['Tiền mặt', 'Chuyển khoản (QR)', 'Thẻ ngân hàng'];

    private const PRINT_MODES = ['In trên giấy in nhiệt', 'In khổ A5', 'Không in'];

    public function products(Request $request): JsonResponse
    {
        $today = CarbonImmutable::today('Asia/Ho_Chi_Minh');
        $batches = DB::table('DUC_TONKHO as k')
            ->join('DMC_DUC_DUOC as d', fn ($join) => $join->on('d.csytid', '=', 'k.csytid')->on('d.mathuoc', '=', 'k.MA_THUOC'))
            ->where('k.csytid', $request->user()->csytid)->where('d.trangthai', true)
            ->whereNotNull('d.gia_ban')->where('k.TRANGTHAI', true)->where('k.SOLUONG', '>', 0)
            ->where('k.HANDUNG', '>=', $today->toDateString())
            ->orderBy('d.tenthuoc')->orderBy('k.HANDUNG')->orderBy('k.id')
            ->get(['d.id as drug_id', 'd.mathuoc', 'd.tenthuoc', 'd.donvi', 'd.gia_ban', 'd.barcode', 'd.cachdung',
                'k.id as lot_id', 'k.SOLO', 'k.HANDUNG', 'k.SOLUONG'])->groupBy('drug_id');

        return response()->json($batches->map(function ($rows) {
            $drug = $rows->first();

            return [
                'id' => $drug->drug_id, 'maHang' => $drug->mathuoc, 'tenHang' => $drug->tenthuoc,
                'barcode' => $drug->barcode ?? '', 'donVi' => $drug->donvi, 'giaBan' => (float) $drug->gia_ban,
                'tonKho' => round((float) $rows->sum('SOLUONG'), 3), 'huongDanMacDinh' => $drug->cachdung ?? '',
                'batches' => $rows->map(fn ($row) => [
                    'id' => $row->lot_id, 'soLo' => $row->SOLO, 'ton' => (float) $row->SOLUONG,
                    'hanDung' => CarbonImmutable::parse($row->HANDUNG)->format('d/m/Y'),
                ])->values(),
            ];
        })->values())->header('Cache-Control', 'private, no-store');
    }

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'cuahang' => ['required', Rule::in(self::STORES)], 'quay' => ['required', Rule::in(self::COUNTERS)],
        ]);
        $today = CarbonImmutable::today('Asia/Ho_Chi_Minh');
        $start = $today->setTimezone(config('app.timezone'));
        $end = $today->addDay()->setTimezone(config('app.timezone'));
        $sales = DonBanDuoc::where('csytid', $request->user()->csytid)->where($filters)
            ->where('ngayban', '>=', $start)->where('ngayban', '<', $end)->latest('id')->get();
        $quantities = DB::table('DUC_CHITIET_DONBAN')->whereIn('donban_id', $sales->modelKeys())
            ->selectRaw('donban_id, SUM(soluong) as quantity')->groupBy('donban_id')->pluck('quantity', 'donban_id');

        return response()->json($sales->map(fn (DonBanDuoc $sale) => $this->summary($sale, (float) ($quantities[$sale->id] ?? 0))))
            ->header('Cache-Control', 'private, no-store');
    }

    public function store(Request $request): JsonResponse
    {
        $money = ['required', 'numeric', 'decimal:0,2', 'between:0,9999999999999999999999.99'];
        $data = $request->validate([
            'key' => ['required', 'uuid'], 'khachhang' => ['nullable', 'string', 'max:150'],
            'cuahang' => ['required', Rule::in(self::STORES)], 'quay' => ['required', Rule::in(self::COUNTERS)],
            'hinhthuc' => ['required', Rule::in(self::PAYMENT_METHODS)], 'chedo_in' => ['required', Rule::in(self::PRINT_MODES)],
            'ghichu' => ['nullable', 'string', 'max:1000'], 'giamgia' => $money, 'tien_nhan' => $money,
            'thanh_tien' => $money,
            'rows' => ['required', 'list', 'min:1', 'max:200'], 'rows.*' => ['array:thuoc_id,tonkho_id,soluong,huongdan'],
            'rows.*.thuoc_id' => ['required', 'integer', 'min:1'],
            'rows.*.tonkho_id' => ['required', 'integer', 'min:1'],
            'rows.*.soluong' => ['required', 'numeric', 'decimal:0,3', 'between:0.001,999999999999.999'],
            'rows.*.huongdan' => ['nullable', 'string', 'max:500'],
        ]);
        $user = $request->user();
        $facility = (int) $user->csytid;
        $hash = hash('sha256', json_encode($data, JSON_THROW_ON_ERROR));

        $sale = DB::transaction(function () use ($data, $user, $facility, $hash) {
            DB::table('DUC_DONBAN')->upsert([[
                'csytid' => $facility, 'nguoi_lap_id' => $user->id, 'khoa_yeucau' => $data['key'], 'ma_noidung' => $hash,
                'khachhang' => $data['khachhang'] ?? null, 'cuahang' => $data['cuahang'], 'quay' => $data['quay'],
                'hinhthuc' => $data['hinhthuc'], 'chedo_in' => $data['chedo_in'], 'ghichu' => $data['ghichu'] ?? null,
            ]], ['khoa_yeucau'], ['khoa_yeucau']);
            $sale = DonBanDuoc::where('khoa_yeucau', $data['key'])->lockForUpdate()->firstOrFail();
            abort_unless((int) $sale->csytid === $facility && (int) $sale->nguoi_lap_id === (int) $user->id, 404);
            if ($sale->ma_noidung !== $hash) {
                $this->invalid('Yêu cầu này đã ghi nhận hóa đơn. Hãy kiểm tra lịch sử trước khi lập hóa đơn khác.');
            }
            if ($sale->ngayban) {
                return $sale;
            }

            $drugs = Duoc::where('csytid', $facility)->whereIn('id', array_column($data['rows'], 'thuoc_id'))
                ->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            $lots = TonKhoDuoc::where('csytid', $facility)->whereIn('id', array_column($data['rows'], 'tonkho_id'))
                ->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            $now = now();
            $today = $now->copy()->setTimezone('Asia/Ho_Chi_Minh')->toDateString();
            $subtotal = BigDecimal::zero();
            $details = [];
            foreach ($data['rows'] as $index => $line) {
                $drug = $drugs->get($line['thuoc_id']);
                $lot = $lots->get($line['tonkho_id']);
                if (! $drug?->trangthai || $drug->gia_ban === null || ! $lot?->TRANGTHAI
                    || $lot->MA_THUOC !== $drug->mathuoc || $lot->HANDUNG < $today) {
                    $this->invalid('Dòng '.($index + 1).' có thuốc hoặc lô không còn đủ điều kiện bán.');
                }
                $quantity = BigDecimal::of((string) $line['soluong']);
                $remaining = BigDecimal::of($lot->SOLUONG)->minus($quantity);
                if ($remaining->isNegative()) {
                    $this->invalid('Tồn kho không đủ cho '.$drug->tenthuoc.' (lô '.$lot->SOLO.').');
                }

                $lot->SOLUONG = (string) $remaining;
                $price = $drug->gia_ban;
                $amount = $quantity->multipliedBy($price)->toScale(2, RoundingMode::HalfUp);
                $subtotal = $subtotal->plus($amount);
                $details[] = [
                    'donban_id' => $sale->id, 'thuoc_id' => $drug->id, 'tonkho_id' => $lot->id,
                    'mathuoc' => $drug->mathuoc, 'tenthuoc' => $drug->tenthuoc, 'donvi' => $drug->donvi,
                    'solo' => $lot->SOLO, 'handung' => $lot->HANDUNG, 'soluong' => (string) $quantity,
                    'dongia' => $price, 'thanhtien' => (string) $amount, 'huongdan' => $line['huongdan'] ?? null,
                ];
            }
            $discount = BigDecimal::of((string) $data['giamgia']);
            $paid = BigDecimal::of((string) $data['tien_nhan']);
            $total = $subtotal->minus($discount);
            if ($total->isNegative() || ! $total->isEqualTo((string) $data['thanh_tien'])) {
                $this->invalid('Giá bán hoặc tổng tiền đã thay đổi. Hãy kiểm tra hóa đơn trước khi thanh toán.');
            }
            if ($paid->isLessThan($total)) {
                $this->invalid('Số tiền khách thanh toán chưa đủ.');
            }

            foreach ($lots as $lot) {
                $lot->save();
            }
            DB::table('DUC_CHITIET_DONBAN')->insert($details);
            $sale->update(['ngayban' => $now, 'tien_hang' => (string) $subtotal, 'giamgia' => (string) $discount,
                'thanh_tien' => (string) $total, 'tien_nhan' => (string) $paid]);
            NhatKyDuoc::ghi($user, 'kho', $sale->maDon(), 'Bán thuốc', count($details).' dòng thuốc');

            return $sale;
        }, 3);

        return response()->json($this->summary($sale, (float) DB::table('DUC_CHITIET_DONBAN')->where('donban_id', $sale->id)->sum('soluong')));
    }

    public function cancel(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        DB::transaction(function () use ($user, $id) {
            $sale = DonBanDuoc::where('csytid', $user->csytid)->whereNotNull('ngayban')->lockForUpdate()->findOrFail($id);
            if ($sale->ngayhuy) {
                return;
            }
            $returns = DB::table('DUC_CHITIET_DONBAN')->where('donban_id', $id)->get()->groupBy('tonkho_id');
            $lots = TonKhoDuoc::where('csytid', $user->csytid)->whereIn('id', $returns->keys())
                ->orderBy('id')->lockForUpdate()->get();
            if ($returns->isEmpty() || $lots->count() !== $returns->count()) {
                $this->invalid('Không tìm đủ lô gốc để hoàn tồn.');
            }
            foreach ($lots as $lot) {
                $quantity = $returns[$lot->id]->reduce(
                    fn (BigDecimal $total, $line) => $total->plus((string) $line->soluong), BigDecimal::of($lot->SOLUONG),
                );
                if ($quantity->isGreaterThan('999999999999.999')) {
                    $this->invalid('Hoàn tồn vượt giới hạn số lượng của lô.');
                }
                $lot->update(['SOLUONG' => (string) $quantity]);
            }
            $sale->update(['ngayhuy' => now(), 'nguoi_huy_id' => $user->id]);
            NhatKyDuoc::ghi($user, 'kho', $sale->maDon(), 'Hủy bán thuốc', 'Hoàn tồn vào lô gốc');
        }, 3);

        return response()->json(['id' => $id, 'cancelled' => true]);
    }

    public function print(Request $request, int $id): Response
    {
        $sale = DonBanDuoc::where('csytid', $request->user()->csytid)->whereNotNull('ngayban')->findOrFail($id);
        $rows = DB::table('DUC_CHITIET_DONBAN')->where('donban_id', $id)->orderBy('id')->get();

        return response()->view('in.ban-hang', [
            'sale' => $sale, 'rows' => $rows, 'code' => $sale->maDon(),
            'issuedAt' => $sale->ngayban->copy()->timezone('Asia/Ho_Chi_Minh')->format('d/m/Y H:i'),
        ])->header('Cache-Control', 'private, no-store');
    }

    /** @return array<string, mixed> */
    private function summary(DonBanDuoc $sale, float $quantity): array
    {
        return [
            'id' => $sale->id, 'code' => $sale->maDon(), 'customer' => $sale->khachhang ?? 'Khách lẻ',
            'time' => $sale->ngayban->copy()->timezone('Asia/Ho_Chi_Minh')->format('d/m/Y H:i:s'),
            'itemCount' => round($quantity, 3), 'total' => (float) $sale->thanh_tien,
            'paymentMethod' => $sale->hinhthuc, 'cancelled' => $sale->ngayhuy !== null,
        ];
    }

    private function invalid(string $message): never
    {
        throw ValidationException::withMessages(['sale' => $message]);
    }
}
