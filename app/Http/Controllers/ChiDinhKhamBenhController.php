<?php

namespace App\Http\Controllers;

use App\Models\Config;
use App\Models\KhamBenh;
use App\Models\NationalPrescriptionSync;
use App\Models\PhieuThanhToan;
use App\Services\DanhMucCongKham;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use stdClass;

class ChiDinhKhamBenhController extends Controller
{
    public function show(Request $request, KhamBenh $exam): JsonResponse
    {
        $facility = $this->authorizeVisit($request, $exam);
        $phieu = DB::table('phieu_chidinh as p')->join('users as u', 'u.id', '=', 'p.nguoi_lap_id')
            ->where('p.khambenh_id', $exam->getKey())->whereNull('p.deleted_at')->orderBy('p.id')
            ->get(['p.*', 'u.name as nguoi_lap']);
        $services = DB::table('chitiet_chidinh_dichvu')->whereIn('phieu_id', $phieu->pluck('id'))
            ->orderBy('id')->get()->groupBy('phieu_id');
        $drugs = DB::table('chitiet_chidinh_thuoc')->whereIn('phieu_id', $phieu->pluck('id'))
            ->orderBy('id')->get()->groupBy('phieu_id');
        $orders = $phieu->map(function ($order) use ($services, $drugs) {
            $isService = $order->loaiphieu === 'dich_vu';

            return [
                'id' => $order->id,
                'code' => ($isService ? 'CD' : 'DT').str_pad((string) $order->id, 6, '0', STR_PAD_LEFT),
                'type' => $order->loaiphieu,
                'createdAt' => CarbonImmutable::parse($order->ngaytao, config('app.timezone'))->toISOString(),
                'creator' => $order->nguoi_lap,
                'loidan' => $order->loidan,
                'thoigianhen' => $order->thoigianhen ? CarbonImmutable::parse($order->thoigianhen, config('app.timezone'))
                    ->setTimezone('Asia/Ho_Chi_Minh')->format('d/m/Y H:i:s') : null,
                'songayhen' => $order->songayhen,
                'rows' => ($isService ? $services : $drugs)->get($order->id, collect())->values(),
            ];
        });
        $sum = fn ($amounts) => $amounts->filter(fn ($amount) => $amount !== null)
            ->reduce(fn (BigDecimal $total, $amount) => $total->plus((string) $amount), BigDecimal::zero());
        $serviceCost = $sum($services->flatten(1)->pluck('thanhtien'));
        $drugAmounts = $drugs->flatten(1)->pluck('thanhtien');
        $drugCost = $sum($drugAmounts);
        $examFee = $exam->gia_cong_kham !== null ? BigDecimal::of((string) $exam->gia_cong_kham) : null;
        $total = $serviceCost->plus($drugCost)->plus($examFee ?? BigDecimal::zero());

        $serviceCatalog = DB::table('DMC_DICHVU as dv')->join('DMC_MANHOM as nhom', 'nhom.id', '=', 'dv.nhom_id')
            ->where('dv.csytid', $facility)->where('dv.trangthai', true)
            ->where('nhom.manhom', '<>', DanhMucCongKham::MA_NHOM)->orderBy('dv.tendichvu')
            ->get(['dv.id', 'dv.madichvu', 'dv.tendichvu', 'dv.donvitinh', 'dv.gia', 'nhom.tennhom']);
        $manualPrescription = Config::usesManualPrescription($facility);
        $drugCatalog = $manualPrescription ? [] : DB::table('DMC_DUC_DUOC')->where('csytid', $facility)->where('trangthai', true)->orderBy('tenthuoc')
            ->get(['id', 'mathuoc', 'tenthuoc', 'donvi', 'duongdung', 'cachdung', 'gia_ban']);
        $templates = DB::table('mau_chidinh')->where('csytid', $facility)->orderBy('tenmau')->get()
            ->map(fn ($row) => ['id' => $row->id, 'type' => $row->loaiphieu, 'name' => $row->tenmau, 'rows' => json_decode($row->noidung, true)]);

        return response()->json($exam->clinicalData() + [
            'exam' => $exam->forExam(),
            'doctor' => $exam->bacSi?->name,
            'orders' => $orders,
            'serviceCatalog' => $serviceCatalog,
            'drugCatalog' => $drugCatalog,
            'manualPrescription' => $manualPrescription,
            'remainingDrugs' => $this->remainingDrugs($exam),
            'templates' => $templates,
            'total' => (string) $total->toScale(2),
            'totalIncomplete' => $drugAmounts->containsStrict(null),
            'costs' => [
                'examFee' => $examFee === null ? null : (string) $examFee->toScale(2),
                'services' => (string) $serviceCost->toScale(2),
                'drugs' => (string) $drugCost->toScale(2),
            ],
        ])->header('Cache-Control', 'no-store');
    }

    /** @return list<array<string, mixed>> */
    private function remainingDrugs(KhamBenh $exam): array
    {
        $timezone = 'Asia/Ho_Chi_Minh';
        $visitDay = $exam->thoidiemkham->toImmutable()->setTimezone($timezone)->startOfDay();
        $rows = DB::table('khambenh as k')
            ->join('phieu_chidinh as p', 'p.khambenh_id', '=', 'k.id')
            ->join('chitiet_chidinh_thuoc as d', 'd.phieu_id', '=', 'p.id')
            ->where('k.benhnhan_id', $exam->benhnhan_id)
            ->where('k.id', '<>', $exam->getKey())
            ->where('k.thoidiemkham', '<=', $exam->thoidiemkham)
            ->where('p.ngaytao', '<=', $exam->thoidiemkham)
            ->where('p.loaiphieu', 'thuoc')
            ->whereNull('p.deleted_at')
            ->orderByDesc('p.ngaytao')->orderByDesc('p.id')->orderBy('d.id')
            ->get(['d.id', 'd.mathuoc', 'd.tenthuoc', 'd.songay', 'p.id as order_id', 'p.ngaytao']);

        $remaining = [];
        foreach ($rows as $row) {
            $issuedDay = CarbonImmutable::parse($row->ngaytao, config('app.timezone'))
                ->setTimezone($timezone)->startOfDay();
            $days = (int) $issuedDay->diffInDays($visitDay);
            $daysLeft = (int) $row->songay - $days;
            if ($daysLeft <= 0) {
                continue;
            }

            $remaining[] = [
                'id' => $row->id,
                'code' => $row->mathuoc,
                'name' => $row->tenthuoc,
                'orderCode' => 'DT'.str_pad((string) $row->order_id, 6, '0', STR_PAD_LEFT),
                'issuedDate' => $issuedDay->format('d/m/Y'),
                'daysLeft' => $daysLeft,
            ];
        }

        return $remaining;
    }

    public function printOrder(Request $request, KhamBenh $exam, string $type, int $order): Response
    {
        $this->authorizeVisit($request, $exam);
        $service = $type === 'dich_vu';
        $receipt = DB::table('phieu_chidinh')->where('khambenh_id', $exam->getKey())
            ->where('loaiphieu', $type)->where('id', $order)->whereNull('deleted_at')->first();
        abort_unless($receipt !== null, 404);

        $rows = DB::table($service ? 'chitiet_chidinh_dichvu' : 'chitiet_chidinh_thuoc')
            ->where('phieu_id', $order)->orderBy('id')->get();
        $patient = $exam->patient->forExam();
        $localDate = fn ($value) => CarbonImmutable::parse($value, config('app.timezone'))
            ->setTimezone('Asia/Ho_Chi_Minh')->format('d/m/Y H:i');

        return response()->view($service ? 'in.chi-dinh-dich-vu' : 'in.don-thuoc', [
            'patient' => $patient,
            'birthDate' => $patient['birthDate'] ? CarbonImmutable::parse($patient['birthDate'])->format('d/m/Y') : null,
            'recordCode' => $exam->dotDieuTri?->maba,
            'doctor' => $exam->bacSi?->name,
            'diagnosis' => $exam->clinicalData()['primary'],
            'code' => ($service ? 'CD' : 'DT').str_pad((string) $order, 6, '0', STR_PAD_LEFT),
            'issuedAt' => $localDate($receipt->ngaytao),
            'followUp' => $receipt->thoigianhen ? $localDate($receipt->thoigianhen) : null,
            'receipt' => $receipt,
            'rows' => $rows,
        ])->header('Cache-Control', 'private, no-store')->header('X-Robots-Tag', 'noindex');
    }

    public function store(Request $request, KhamBenh $exam, string $type): JsonResponse
    {
        $facility = $this->authorizeVisit($request, $exam, true);
        $data = $request->validate($this->rules($type) + $this->followUpRules() + [
            'requestKey' => ['required', 'uuid'],
        ]);

        $id = DB::transaction(function () use ($request, $exam, $type, $facility, $data) {
            KhamBenh::lockForUpdate()->findOrFail($exam->id)->kiemTraConMo();
            $existing = DB::table('phieu_chidinh')->where('khoa_yeucau', $data['requestKey'])->first();
            if ($existing) {
                if ((int) $existing->khambenh_id !== (int) $exam->getKey() || $existing->loaiphieu !== $type) {
                    throw ValidationException::withMessages(['requestKey' => 'Phiếu chỉ định không khớp với lượt khám.']);
                }

                return $existing->id;
            }

            PhieuThanhToan::kiemTraChuaThanhToan($exam->id);
            $items = $this->pricedRows($data['rows'], $type, $facility);
            $id = DB::table('phieu_chidinh')->insertGetId([
                'khambenh_id' => $exam->getKey(),
                'nguoi_lap_id' => $request->user()->getAuthIdentifier(),
                'khoa_yeucau' => $data['requestKey'],
                'loaiphieu' => $type,
                'ngaytao' => now(),
            ] + $this->followUpAttributes($data, $type));
            DB::table($type === 'dich_vu' ? 'chitiet_chidinh_dichvu' : 'chitiet_chidinh_thuoc')
                ->insert(array_map(fn ($item) => $item + ['phieu_id' => $id], $items));

            return $id;
        }, 3);

        return response()->json(['id' => $id]);
    }

    public function update(Request $request, KhamBenh $exam, string $type, int $order): JsonResponse
    {
        $facility = $this->authorizeVisit($request, $exam, true);
        $data = $request->validate($this->rules($type) + $this->followUpRules());

        DB::transaction(function () use ($exam, $type, $order, $facility, $data) {
            KhamBenh::lockForUpdate()->findOrFail($exam->id)->kiemTraConMo();
            $header = DB::table('phieu_chidinh')->where('khambenh_id', $exam->getKey())
                ->where('loaiphieu', $type)->where('id', $order)->whereNull('deleted_at');
            abort_unless($header->lockForUpdate()->first() !== null, 404);

            if ($type === 'thuoc') {
                $sync = NationalPrescriptionSync::where('order_id', $order)->lockForUpdate()->first();
                if ($sync && ($sync->sync_status !== NationalPrescriptionSync::DRAFT || $sync->retry_count > 0)) {
                    throw ValidationException::withMessages(['order' => 'Đơn đã được xử lý liên thông. Hãy đối soát hoặc yêu cầu thay thế.']);
                }
                if ($sync) {
                    $sync->delete();
                    DB::table('national_prescription_logs')->insert([
                        'csytid' => $facility, 'order_id' => $order, 'actor_id' => $exam->nguoi_kham_id,
                        'action' => 'RESET_FINALIZATION', 'created_at' => now(),
                    ]);
                }
            }

            $details = DB::table($type === 'dich_vu' ? 'chitiet_chidinh_dichvu' : 'chitiet_chidinh_thuoc')->where('phieu_id', $order);
            $previous = $details->orderBy('id')->get()->keyBy($type === 'dich_vu' ? 'dichvu_id' : 'thuoc_id')->all();
            PhieuThanhToan::kiemTraChuaThanhToan($exam->id);
            $items = $this->pricedRows($data['rows'], $type, $facility, $previous);
            $header->update($this->followUpAttributes($data, $type));
            $details->delete();
            DB::table($type === 'dich_vu' ? 'chitiet_chidinh_dichvu' : 'chitiet_chidinh_thuoc')
                ->insert(array_map(fn ($item) => $item + ['phieu_id' => $order], $items));
        }, 3);

        return response()->json(['id' => $order]);
    }

    /** @return array<string, list<string>> */
    private function followUpRules(): array
    {
        return [
            'loidan' => ['nullable', 'string', 'max:4000'],
            'thoigianhen' => ['nullable', 'date_format:d/m/Y H:i:s,d/m/Y'],
            'songayhen' => ['nullable', 'integer', 'between:0,65535'],
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function followUpAttributes(array $data, string $type): array
    {
        $followUp = $type === 'thuoc' ? ($data['thoigianhen'] ?? null) : null;

        return [
            'loidan' => $type === 'thuoc' ? ($data['loidan'] ?? null) : null,
            'thoigianhen' => $followUp
                ? CarbonImmutable::createFromFormat(strlen($followUp) === 10 ? '!d/m/Y' : 'd/m/Y H:i:s', $followUp, 'Asia/Ho_Chi_Minh')
                    ->setTimezone(config('app.timezone'))
                : null,
            'songayhen' => $type === 'thuoc' ? ($data['songayhen'] ?? null) : null,
        ];
    }

    public function template(Request $request, KhamBenh $exam, string $type): JsonResponse
    {
        $facility = $this->authorizeVisit($request, $exam, true);
        $data = $request->validate($this->rules($type) + ['name' => ['required', 'string', 'max:100']]);
        $this->pricedRows($data['rows'], $type, $facility);
        $template = array_map(fn ($row) => array_diff_key($row, array_flip(['ghichu', 'phongthuchien', 'vitri_pttt'])), $data['rows']);
        DB::table('mau_chidinh')->upsert([[
            'csytid' => $facility, 'loaiphieu' => $type, 'tenmau' => $data['name'],
            'noidung' => json_encode($template, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE),
        ]], ['csytid', 'loaiphieu', 'tenmau'], ['noidung']);

        return response()->json(['saved' => true]);
    }

    private function authorizeVisit(Request $request, KhamBenh $exam, bool $write = false): int
    {
        $facility = $request->user()->getAttribute('csytid');
        abort_if($facility === null || ! $exam->patient()->where('csytid', $facility)->exists(), 404);
        abort_if($write && (int) $exam->nguoi_kham_id !== (int) $request->user()->getAuthIdentifier(), 403);

        return (int) $facility;
    }

    /** @return array<string, list<string>> */
    private function rules(string $type): array
    {
        return ['rows' => ['required', 'array', 'min:1', 'max:100']] + ($type === 'dich_vu' ? [
            'rows.*' => ['array:dichvu_id,soluong,ghichu,loaimau,phongthuchien,vitri_pttt'],
            'rows.*.dichvu_id' => ['required', 'integer', 'distinct:strict', 'min:1'],
            'rows.*.soluong' => ['required', 'integer', 'between:1,65535'],
            'rows.*.ghichu' => ['nullable', 'string', 'max:500'],
            'rows.*.loaimau' => ['nullable', 'string', 'max:100'],
            'rows.*.phongthuchien' => ['nullable', 'string', 'max:150'],
            'rows.*.vitri_pttt' => ['nullable', 'string', 'max:150'],
        ] : [
            'rows.*' => ['array:thuoc_id,tenthuoc,donvi,dongia,duongdung,songay,lieusang,lieutrua,lieuchieu,lieutoi,soluong,lieudung,cachdung,ghichu'],
            'rows.*.thuoc_id' => ['nullable', 'integer', 'min:1'],
            'rows.*.tenthuoc' => ['required_without:rows.*.thuoc_id', 'nullable', 'string', 'max:255'],
            'rows.*.donvi' => ['nullable', 'string', 'max:50'],
            'rows.*.dongia' => ['required_without:rows.*.thuoc_id', 'nullable', 'numeric', 'decimal:0,2', 'between:0,9999999999999.99'],
            'rows.*.duongdung' => ['required', 'string', 'max:100'],
            'rows.*.songay' => ['required', 'integer', 'between:1,65535'],
            'rows.*.soluong' => ['required', 'numeric', 'decimal:0,3', 'between:0.001,999999999.999'],
            ...array_fill_keys(['rows.*.lieusang', 'rows.*.lieutrua', 'rows.*.lieuchieu', 'rows.*.lieutoi'], ['nullable', 'numeric', 'decimal:0,3', 'between:0,999999.999']),
            'rows.*.lieudung' => ['nullable', 'string', 'max:255'],
            'rows.*.cachdung' => ['required', 'string', 'max:500'],
            'rows.*.ghichu' => ['nullable', 'string', 'max:500'],
        ]);
    }

    /**
     * @param  array<int, array<string, mixed>>  $rows
     * @param  array<array-key, stdClass>  $previous
     * @return array<int, array<string, mixed>>
     */
    private function pricedRows(array $rows, string $type, int $facility, array $previous = []): array
    {
        $isService = $type === 'dich_vu';
        $idField = $isService ? 'dichvu_id' : 'thuoc_id';
        $ids = array_filter(array_column($rows, $idField));
        $manualAllowed = ! $isService && (isset($previous['']) || Config::usesManualPrescription($facility));
        $catalog = $ids === [] ? collect() : DB::table($isService ? 'DMC_DICHVU' : 'DMC_DUC_DUOC')->where('csytid', $facility)->where('trangthai', true)
            ->when($isService, fn ($query) => $query->whereNotIn('nhom_id', DB::table('DMC_MANHOM')
                ->where('csytid', $facility)->where('manhom', DanhMucCongKham::MA_NHOM)->select('id')))
            ->whereIn('id', $ids)->get()->keyBy('id');

        return array_map(function ($row, $index) use ($catalog, $idField, $isService, $previous, $manualAllowed) {
            $defaults = $isService
                ? ['ghichu' => null, 'loaimau' => null, 'phongthuchien' => null, 'vitri_pttt' => null]
                : ['lieusang' => null, 'lieutrua' => null, 'lieuchieu' => null, 'lieutoi' => null, 'lieudung' => null, 'ghichu' => null];
            $id = $row[$idField] ?? null;
            if ($id === null) {
                if (! $manualAllowed) {
                    throw ValidationException::withMessages(["rows.$index.thuoc_id" => 'Cơ sở chưa bật kê thuốc thủ công.']);
                }
                $price = (string) BigDecimal::of((string) $row['dongia'])->toScale(2);
                $snapshot = ['thuoc_id' => null, 'mathuoc' => '', 'tenthuoc' => $row['tenthuoc'], 'donvi' => $row['donvi'] ?? ''];
            } else {
                $item = $catalog->get($id);
                $saved = $previous[$id] ?? null;
                if (! $item && ! $saved) {
                    throw ValidationException::withMessages(["rows.$index.$idField" => 'Mục đã ngừng sử dụng hoặc không thuộc cơ sở y tế.']);
                }
                $price = $saved ? $saved->dongia : ($isService ? $item->gia : $item->gia_ban);
                $source = $saved ?? $item;
                $snapshot = $isService
                    ? ['madichvu' => $source->madichvu, 'tendichvu' => $source->tendichvu, 'donvitinh' => $source->donvitinh]
                    : ['mathuoc' => $source->mathuoc, 'tenthuoc' => $source->tenthuoc, 'donvi' => $source->donvi];
            }
            $amount = $price === null ? null : (string) BigDecimal::of((string) $price)
                ->multipliedBy((string) $row['soluong'])->toScale(2, RoundingMode::HalfUp);

            return array_replace($row + $defaults, $snapshot, ['dongia' => $price, 'thanhtien' => $amount]);
        }, $rows, array_keys($rows));
    }
}
