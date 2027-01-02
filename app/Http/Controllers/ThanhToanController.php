<?php

namespace App\Http\Controllers;

use App\Models\KhamBenh;
use App\Models\PhieuThanhToan;
use App\Models\TrangThai;
use Brick\Math\BigDecimal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * @phpstan-type ChargeLine array{id: string, group: string, name: mixed, qty: mixed, price: mixed, amount: mixed}
 */
class ThanhToanController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $facility = $request->user()->csytid;
        abort_unless($facility > 0, 403);

        $visits = DB::table('khambenh as k')->join('DMC_BENHNHAN as b', 'b.id', '=', 'k.benhnhan_id')
            ->where('b.csytid', $facility)->orderByDesc('k.thoidiemkham')->orderByDesc('k.id')
            ->get(['k.id', 'b.tenbenhnhan as patientName', 'k.thoidiemkham as startedAt']);

        return response()->json(['visits' => $visits, 'creator' => $request->user()->name])->header('Cache-Control', 'private, no-store');
    }

    public function show(Request $request, KhamBenh $exam): JsonResponse
    {
        $this->authorizeVisit($request, $exam);

        return DB::transaction(function () use ($exam) {
            $exam = KhamBenh::with(['patient', 'trangThai', 'dotDieuTri'])->lockForUpdate()->findOrFail($exam->id);
            $lines = $this->charges($exam);
            $receipts = PhieuThanhToan::cuaLuotKham($exam->id)->latest('id')->get();
            $ledger = $this->ledger($receipts);
            $creators = DB::table('users')->whereIn('id', $receipts->pluck('nguoi_lap_id'))->pluck('name', 'id');

            return response()->json([
                'id' => $exam->id,
                'patientCode' => 'BN'.str_pad((string) $exam->patient->getKey(), 6, '0', STR_PAD_LEFT),
                'patientName' => $exam->patient->tenbenhnhan,
                'patientBirthDate' => $exam->patient->ngaysinh,
                'medicalRecordCode' => $exam->dotDieuTri?->maba,
                'statusId' => $exam->trangthai_id,
                'dischargeAt' => '', 'bhytCode' => '',
                'closed' => $ledger['settled'], 'statusName' => $exam->trangThai?->ten_trangthai, 'advance' => (string) $ledger['TAM_UNG'],
                'refund' => (string) $ledger['HOAN_UNG'], 'paid' => (string) $ledger['THU_TIEN'],
                'discount' => (string) $ledger['discount'], 'total' => (string) $this->total($lines),
                'incomplete' => $lines->contains(fn ($line) => $line['price'] === null),
                'lines' => $lines,
                'receipts' => $receipts->map(fn (PhieuThanhToan $receipt) => [
                    'id' => $receipt->id, 'code' => $receipt->maPhieu(), 'type' => $receipt->loai,
                    'amount' => $receipt->sotien, 'discount' => $receipt->miengiam, 'total' => $receipt->tong_chiphi,
                    'counter' => $receipt->quay, 'paymentType' => $receipt->hinhthuc,
                    'creator' => $creators[$receipt->nguoi_lap_id] ?? '',
                    'date' => $receipt->ngay_lap->copy()->timezone('Asia/Ho_Chi_Minh')->format('Y-m-d\TH:i'),
                    'approvedAt' => $receipt->ngay_duyet?->copy()->timezone('Asia/Ho_Chi_Minh')->format('Y-m-d\TH:i'),
                    'cancelled' => $receipt->ngay_huy !== null, 'reason' => $receipt->lydo, 'note' => $receipt->ghichu,
                ]),
            ])->header('Cache-Control', 'private, no-store');
        }, 3);
    }

    public function store(Request $request, KhamBenh $exam): JsonResponse
    {
        $this->authorizeVisit($request, $exam);
        $money = ['required', 'numeric', 'decimal:0,2', 'between:0,999999999999999.99'];
        $data = $request->validate([
            'key' => ['required', 'uuid'], 'type' => ['required', Rule::in(['THU_TIEN', 'TAM_UNG', 'HOAN_UNG'])],
            'paymentType' => ['required', Rule::in(['TIENMAT', 'CHUYENKHOAN', 'THE'])],
            'counter' => ['required', 'integer', Rule::in([2, 4])],
            'amount' => $money, 'discount' => $money,
            'reason' => ['nullable', 'string', 'max:500'], 'note' => ['nullable', 'string', 'max:500'],
        ]);

        $receipt = DB::transaction(function () use ($request, $exam, $data) {
            $exam = KhamBenh::lockForUpdate()->findOrFail($exam->id);
            $existing = PhieuThanhToan::where('khoa_yeucau', $data['key'])->first();
            if ($existing) {
                abort_unless((int) $existing->khambenh_id === $exam->id
                    && (int) $existing->nguoi_lap_id === (int) $request->user()->id, 404);
                if ($existing->loai !== $data['type'] || $existing->hinhthuc !== $data['paymentType']
                    || (int) $existing->quay !== (int) $data['counter']
                    || ! BigDecimal::of($existing->sotien)->isEqualTo((string) $data['amount'])
                    || ! BigDecimal::of($existing->miengiam)->isEqualTo((string) $data['discount'])
                    || $existing->lydo !== ($data['reason'] ?? null) || $existing->ghichu !== ($data['note'] ?? null)) {
                    $this->invalid('Phiếu đã được lưu với nội dung khác. Hãy tải lại lượt khám.');
                }

                return $existing;
            }

            $lines = $this->charges($exam);
            $total = $this->total($lines);
            $ledger = $this->ledger(PhieuThanhToan::cuaLuotKham($exam->id)->get());
            $type = $data['type'];
            $amount = BigDecimal::of((string) $data['amount']);
            $discount = BigDecimal::of((string) $data['discount']);
            if (! $discount->isZero() && ($type !== 'THU_TIEN' || empty($data['reason']))) {
                $this->invalid('Miễn giảm chỉ áp dụng khi thu viện phí và cần có lý do.');
            }
            if ($type === 'TAM_UNG') {
                if ($ledger['settled'] || ! $amount->isPositive()) {
                    $this->invalid('Nhập số tiền tạm ứng lớn hơn 0 cho lượt chưa quyết toán.');
                }
            } elseif ($type === 'HOAN_UNG') {
                $excess = $ledger['TAM_UNG']->minus($ledger['HOAN_UNG'])->plus($ledger['THU_TIEN'])
                    ->minus($total->minus($ledger['discount']));
                if (! $ledger['settled'] || ! $amount->isPositive() || $amount->isGreaterThan($excess) || empty($data['reason'])) {
                    $this->invalid('Chỉ hoàn phần tạm ứng còn dư sau quyết toán và cần nhập lý do.');
                }
            } else {
                if ($ledger['settled'] || $lines->isEmpty() || $lines->contains(fn ($line) => $line['price'] === null)) {
                    $this->invalid('Lượt khám đã quyết toán, chưa có chi phí hoặc còn mục chưa có giá.');
                }
                if ($discount->isGreaterThan($total)) {
                    $this->invalid('Miễn giảm không được vượt tổng chi phí.');
                }
                $due = BigDecimal::max(BigDecimal::zero(), $total->minus($discount)->minus($ledger['TAM_UNG'])->plus($ledger['HOAN_UNG']));
                if (! $due->isEqualTo($amount)) {
                    $this->invalid('Số tiền cần thu đã thay đổi. Hãy tải lại lượt khám và kiểm tra trước khi lưu.');
                }
            }

            if ($type === 'THU_TIEN') {
                $this->setPaymentStatus($exam, 'VP_02');
            }

            return PhieuThanhToan::create([
                'khambenh_id' => $exam->id, 'nguoi_lap_id' => $request->user()->id, 'khoa_yeucau' => $data['key'],
                'loai' => $type, 'hinhthuc' => $data['paymentType'], 'quay' => $data['counter'],
                'tong_chiphi' => (string) $total, 'miengiam' => (string) $discount, 'sotien' => (string) $amount,
                'hoten_benhnhan' => $exam->patient->tenbenhnhan,
                'lydo' => $data['reason'] ?? null, 'ghichu' => $data['note'] ?? null, 'ngay_lap' => now(),
            ]);
        }, 3);

        return response()->json(['id' => $receipt->id, 'code' => $receipt->maPhieu()]);
    }

    public function approve(Request $request, KhamBenh $exam, int $receipt): JsonResponse
    {
        $this->authorizeVisit($request, $exam);
        $data = $request->validate(['approved' => ['required', 'boolean']]);
        DB::transaction(function () use ($request, $exam, $receipt, $data) {
            KhamBenh::lockForUpdate()->findOrFail($exam->id);
            $record = PhieuThanhToan::cuaLuotKham($exam->id)->findOrFail($receipt);
            abort_if($record->ngay_huy !== null, 409);
            if ((bool) $record->ngay_duyet !== (bool) $data['approved']) {
                $record->update([
                    'ngay_duyet' => $data['approved'] ? now() : null,
                    'nguoi_duyet_id' => $data['approved'] ? $request->user()->id : null,
                ]);
            }
        }, 3);

        return response()->json(['id' => $receipt]);
    }

    public function cancel(Request $request, KhamBenh $exam, int $receipt): JsonResponse
    {
        $this->authorizeVisit($request, $exam);
        $data = $request->validate(['reason' => ['required', 'string', 'max:500']]);
        DB::transaction(function () use ($request, $exam, $receipt, $data) {
            $exam = KhamBenh::lockForUpdate()->findOrFail($exam->id);
            $record = PhieuThanhToan::cuaLuotKham($exam->id)->findOrFail($receipt);
            if ($record->ngay_huy !== null) {
                return;
            }
            $latest = PhieuThanhToan::cuaLuotKham($exam->id)->whereNull('ngay_huy')->max('id');
            if ($record->ngay_duyet || (int) $latest !== $receipt) {
                $this->invalid('Chỉ hủy được phiếu còn hiệu lực mới nhất sau khi bỏ duyệt.');
            }
            if ($record->loai === 'THU_TIEN') {
                $this->setPaymentStatus($exam, 'VP_01');
            }
            $record->update(['ngay_huy' => now(), 'nguoi_huy_id' => $request->user()->id, 'lydo_huy' => $data['reason']]);
        }, 3);

        return response()->json(['id' => $receipt]);
    }

    public function printReceipt(Request $request, KhamBenh $exam, int $receipt): Response
    {
        $this->authorizeVisit($request, $exam);
        $record = PhieuThanhToan::cuaLuotKham($exam->id)->findOrFail($receipt);

        return response()->view('in.thanh-toan', [
            'receipt' => $record, 'code' => $record->maPhieu(),
            'date' => $record->ngay_lap->copy()->timezone('Asia/Ho_Chi_Minh')->format('d/m/Y H:i'),
            'creator' => DB::table('users')->where('id', $record->nguoi_lap_id)->value('name'),
        ])->header('Cache-Control', 'private, no-store')->header('X-Robots-Tag', 'noindex');
    }

    private function authorizeVisit(Request $request, KhamBenh $exam): void
    {
        $facility = $request->user()->csytid;
        abort_unless($facility > 0 && $exam->patient()->where('csytid', $facility)->exists(), 404);
    }

    private function setPaymentStatus(KhamBenh $exam, string $code): void
    {
        $parentId = TrangThai::where('ma_trangthai', 'VP')->value('id');
        $statusId = $parentId === null ? null : TrangThai::where('ma_trangthai', $code)
            ->where('trangthai_cha', $parentId)->value('id');

        if ($statusId === null) {
            $this->invalid("Thiếu trạng thái $code thuộc nhóm Viện phí (VP).");
        }

        $exam->forceFill(['trangthai_id' => $statusId])->save();
    }

    /** @return Collection<int, ChargeLine> */
    private function charges(KhamBenh $exam): Collection
    {
        $lines = [];
        if ($exam->cong_kham_id !== null) {
            $lines[] = ['id' => 'cong-kham', 'group' => 'Công khám', 'name' => $exam->ten_cong_kham, 'qty' => 1,
                'price' => $exam->gia_cong_kham, 'amount' => $exam->gia_cong_kham];
        }
        foreach ([
            ['chitiet_chidinh_dichvu', 'dich_vu', 'Dịch vụ', 'tendichvu'],
            ['chitiet_chidinh_thuoc', 'thuoc', 'Thuốc, vật tư', 'tenthuoc'],
        ] as [$table, $type, $group, $name]) {
            $details = DB::table("$table as d")->join('phieu_chidinh as p', 'p.id', '=', 'd.phieu_id')
                ->where('p.khambenh_id', $exam->id)->where('p.loaiphieu', $type)->whereNull('p.deleted_at')->orderBy('d.id')
                ->get(['d.id', "d.$name as name", 'd.soluong', 'd.dongia', 'd.thanhtien']);
            foreach ($details as $detail) {
                $lines[] = ['id' => "$type-$detail->id", 'group' => $group, 'name' => $detail->name,
                    'qty' => $detail->soluong, 'price' => $detail->dongia, 'amount' => $detail->thanhtien];
            }
        }

        return collect($lines);
    }

    /** @param Collection<int, ChargeLine> $lines */
    private function total(Collection $lines): BigDecimal
    {
        return $lines->reduce(fn (BigDecimal $total, array $line) => $total->plus((string) ($line['amount'] ?? 0)), BigDecimal::zero())->toScale(2);
    }

    /**
     * @param  Collection<int, PhieuThanhToan>  $receipts
     * @return array{TAM_UNG: BigDecimal, HOAN_UNG: BigDecimal, THU_TIEN: BigDecimal, discount: BigDecimal, settled: bool}
     */
    private function ledger(Collection $receipts): array
    {
        $discount = BigDecimal::zero()->toScale(2);
        $sums = array_fill_keys(['TAM_UNG', 'HOAN_UNG', 'THU_TIEN'], $discount);
        $settled = false;
        foreach ($receipts as $receipt) {
            if ($receipt->ngay_huy === null) {
                $sums[$receipt->loai] = $sums[$receipt->loai]->plus($receipt->sotien);
                if ($receipt->loai === 'THU_TIEN') {
                    $settled = true;
                    $discount = $discount->plus($receipt->miengiam);
                }
            }
        }

        return [
            'TAM_UNG' => $sums['TAM_UNG'], 'HOAN_UNG' => $sums['HOAN_UNG'], 'THU_TIEN' => $sums['THU_TIEN'],
            'discount' => $discount, 'settled' => $settled,
        ];
    }

    private function invalid(string $message): never
    {
        throw ValidationException::withMessages(['amount' => $message]);
    }
}
