<?php

namespace App\Http\Controllers;

use App\Models\Duoc;
use App\Models\NhatKyDuoc;
use App\Services\DocTepNhapKho;
use Carbon\CarbonImmutable;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use stdClass;

class DuocController extends Controller
{
    private const GROUPS = [
        'TANDUOC' => 'Thuốc tân dược',
        'TIEMTRUYEN' => 'Thuốc tiêm truyền',
        'DUNGNGOAI' => 'Thuốc dùng ngoài',
        'HOACHAT' => 'Hóa chất xét nghiệm',
        'SINHPHAM' => 'Sinh phẩm & Vắc xin',
    ];

    private const TEXT_FIELDS = [
        'maTvt' => ['mathuoc', 40], 'tenTvt' => ['tenthuoc', 255], 'hoatChat' => ['hoatchat', 255],
        'hamLuong' => ['hamluong', 150], 'donVi' => ['donvi', 50], 'duongDung' => ['duongdung', 100],
        'nhomThau' => ['nhomthau', 50], 'goiThau' => ['goithau', 50], 'qdThau' => ['qdthau', 100],
        'hangSanXuat' => ['hangsanxuat', 255], 'sdk' => ['sdk', 100],
    ];

    private const PRICES = [
        'giaDv' => 'gia_dv', 'giaBh' => 'gia_bh', 'giaNhap' => 'gia_nhap',
        'giaBan' => 'gia_ban', 'giaNhanDan' => 'gia_nhandan', 'giaNuocNgoai' => 'gia_nuocngoai',
    ];

    public function index(Request $request): JsonResponse
    {
        $facility = $this->facility($request);
        $groups = DB::table('DMC_DUC_MANHOM')->where('csytid', $facility)->orderBy('tennhom')
            ->get(['id as value', 'tennhom as name'])
            ->map(fn ($group) => ['value' => (string) $group->value, 'name' => $group->name]);
        foreach (self::GROUPS as $code => $name) {
            if (! $groups->contains('name', $name)) {
                $groups->push(['value' => 'default-'.$code, 'name' => $name]);
            }
        }
        $logs = NhatKyDuoc::where('csytid', $facility)->where('loai', 'thuoc')->latest('id')->limit(200)->get()
            ->map(fn (NhatKyDuoc $log) => [
                'id' => $log->id, 'thoiGian' => $log->thoigian->timezone('Asia/Ho_Chi_Minh')->format('d/m/Y H:i'),
                'nguoiThucHien' => $log->nguoithuchien, 'hanhDong' => $log->hanhdong,
                'maTvt' => $log->madoituong, 'chiTiet' => $log->chitiet,
            ]);

        return response()->json([
            'items' => $this->catalog($facility), 'groups' => $groups, 'logs' => $logs,
            'autoCode' => (bool) config('duoc.tu_sinh_ma_thuoc'),
        ]);
    }

    public function lietKeNhapKho(Request $request): JsonResponse
    {
        return response()->json($this->catalog($this->facility($request), true));
    }

    public function docTepNhapKho(Request $request, DocTepNhapKho $reader): JsonResponse
    {
        $facility = $this->facility($request);
        $request->validate(['tep' => ['required', 'file', 'max:2048', 'extensions:csv,xlsx']]);
        $drugs = $this->catalog($facility, true);
        $byCode = $drugs->keyBy(fn ($drug) => mb_strtolower($drug['maTvt']));
        $byBarcode = $drugs->filter(fn ($drug) => $drug['barcode'] !== '')
            ->groupBy(fn ($drug) => mb_strtolower($drug['barcode']));
        $rows = [];
        foreach ($reader->read($request->file('tep')) as $line) {
            $code = mb_strtolower($line['mathuoc']);
            $matches = $byBarcode->get($code);
            $drug = $byCode->get($code) ?? ($matches?->count() === 1 ? $matches->first() : null);
            $validator = Validator::make($line, [
                'mathuoc' => ['required'],
                'soluong' => ['required', 'numeric', 'decimal:0,3', 'between:0.001,999999999999.999'],
                'solo' => ['required', 'string', 'max:50'],
                'handung' => ['required', 'date_format:Y-m-d'],
            ]);
            if ($validator->fails() || ! $drug) {
                throw ValidationException::withMessages([
                    'tep' => 'Dòng '.$line['dong'].' có mã thuốc, số lượng, số lô hoặc hạn dùng không hợp lệ.',
                ]);
            }
            $rows[] = [
                'drug' => $drug, 'soLuong' => (float) $line['soluong'],
                'soLo' => $line['solo'], 'hanDung' => $line['handung'],
            ];
        }

        return response()->json($rows);
    }

    public function store(Request $request): JsonResponse
    {
        return $this->save($request, new Duoc);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        return $this->save($request, Duoc::where('csytid', $this->facility($request))->findOrFail($id));
    }

    public function destroy(Request $request): JsonResponse
    {
        $data = $request->validate(['ids' => ['required', 'array', 'min:1', 'max:500'], 'ids.*' => ['integer', 'distinct', 'min:1']]);
        try {
            DB::transaction(function () use ($request, $data) {
                $rows = Duoc::where('csytid', $this->facility($request))->whereIn('id', $data['ids'])->orderBy('id')->lockForUpdate()->get();
                abort_if($rows->count() !== count($data['ids']), 404);
                foreach ($rows as $drug) {
                    $drug->delete();
                    NhatKyDuoc::ghi($request->user(), 'thuoc', $drug->mathuoc, 'Xóa', $drug->tenthuoc);
                }
            }, 3);
        } catch (QueryException $exception) {
            if (! in_array($exception->errorInfo[0] ?? null, ['23000', '23503'], true)) {
                throw $exception;
            }
            throw ValidationException::withMessages(['ids' => 'Thuốc đã có tồn kho, phiếu nhập hoặc chỉ định. Hãy chuyển sang Ngừng hoạt động.']);
        }

        return response()->json(['deleted' => count($data['ids'])]);
    }

    private function save(Request $request, Duoc $drug): JsonResponse
    {
        $facility = $this->facility($request);
        $uniqueCode = Rule::unique('DMC_DUC_DUOC', 'mathuoc')->where('csytid', $facility);
        if ($drug->exists) {
            $uniqueCode->ignore($drug->getKey());
        }
        $rules = [
            'maTvt' => [$drug->exists || ! config('duoc.tu_sinh_ma_thuoc') ? 'required' : 'nullable', 'string', 'max:40', $uniqueCode],
            'nhomId' => ['required', 'string', 'max:50'],
            'trangThai' => ['required', Rule::in(['Đang hoạt động', 'Ngừng hoạt động'])],
            'ngayQd' => ['nullable', 'date_format:d/m/Y,Y-m-d'],
        ];
        foreach (self::TEXT_FIELDS as $field => [, $max]) {
            $rules[$field] ??= [in_array($field, ['tenTvt', 'donVi'], true) ? 'required' : 'nullable', 'string', 'max:'.$max];
        }
        foreach (self::PRICES as $field => $column) {
            $rules[$field] = ['nullable', 'numeric', 'decimal:0,2', 'between:0,9999999999999.99'];
        }
        $data = $request->validate($rules, ['maTvt.unique' => 'Mã thuốc đã tồn tại trong cơ sở y tế.']);

        try {
            DB::transaction(function () use ($request, $drug, $facility, $data) {
                $attributes = [
                    'csytid' => $facility, 'nhom_id' => $this->groupId($facility, $data['nhomId']),
                    'trangthai' => $data['trangThai'] === 'Đang hoạt động',
                    'ngay_qd' => isset($data['ngayQd'])
                        ? CarbonImmutable::createFromFormat(str_contains($data['ngayQd'], '/') ? '!d/m/Y' : '!Y-m-d', $data['ngayQd'])->toDateString()
                        : null,
                ];
                foreach (self::TEXT_FIELDS as $field => [$column]) {
                    $attributes[$column] = $data[$field] ?? null;
                }
                foreach (self::PRICES as $field => $column) {
                    $attributes[$column] = $data[$field] ?? null;
                }
                $action = $drug->exists ? 'Cập nhật' : 'Thêm mới';
                $drug->forceFill($attributes)->save();
                NhatKyDuoc::ghi($request->user(), 'thuoc', $drug->mathuoc, $action, $drug->tenthuoc);
            }, 3);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['maTvt' => 'Mã thuốc đã tồn tại trong cơ sở y tế.']);
        }

        return response()->json(['id' => $drug->getKey(), 'maTvt' => $drug->mathuoc]);
    }

    private function groupId(int $facility, string $value): int
    {
        $groups = DB::table('DMC_DUC_MANHOM')->where('csytid', $facility);
        if (str_starts_with($value, 'default-') && isset(self::GROUPS[$code = substr($value, 8)])) {
            DB::table('DMC_DUC_MANHOM')->insertOrIgnore(['csytid' => $facility, 'manhom' => $code, 'tennhom' => self::GROUPS[$code]]);
            $id = $groups->where('manhom', $code)->value('id');
        } else {
            $id = ctype_digit($value) ? $groups->where('id', $value)->value('id') : null;
        }
        if (! $id) {
            throw ValidationException::withMessages(['nhomId' => 'Nhóm thuốc không hợp lệ.']);
        }

        return (int) $id;
    }

    /** @return Collection<int, array<string, mixed>> */
    private function catalog(int $facility, bool $activeOnly = false): Collection
    {
        return DB::table('DMC_DUC_DUOC as d')->join('DMC_DUC_MANHOM as n', 'n.id', '=', 'd.nhom_id')
            ->where('d.csytid', $facility)->when($activeOnly, fn ($query) => $query->where('d.trangthai', true))
            ->orderBy('d.id')->get(['d.*', 'n.tennhom'])->map(fn (stdClass $row): array => $this->catalogRow($row));
    }

    /** @return array<string, mixed> */
    private function catalogRow(stdClass $row): array
    {
        $item = [
            'id' => $row->id, 'nhomId' => (string) $row->nhom_id, 'nhom' => $row->tennhom, 'barcode' => $row->barcode ?? '',
            'trangThai' => $row->trangthai ? 'Đang hoạt động' : 'Ngừng hoạt động',
            'ngayQd' => $row->ngay_qd ? CarbonImmutable::parse($row->ngay_qd)->format('d/m/Y') : '',
        ];
        foreach (self::TEXT_FIELDS as $field => [$column]) {
            $item[$field] = $row->{$column} ?? '';
        }
        foreach (self::PRICES as $field => $column) {
            $item[$field] = $row->{$column} === null ? null : (float) $row->{$column};
        }

        return $item;
    }

    private function facility(Request $request): int
    {
        abort_unless($request->user()->csytid > 0, 403);

        return (int) $request->user()->csytid;
    }
}
