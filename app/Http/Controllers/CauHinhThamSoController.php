<?php

namespace App\Http\Controllers;

use App\Models\Config;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CauHinhThamSoController extends Controller
{
    private const GROUPS = [
        'Hành chính, đón tiếp ngoại trú',
        'Khám bệnh & Chỉ định',
        'Dược & Kho thuốc',
        'Hệ thống & Chữ ký số',
    ];

    public function index(Request $request): JsonResponse
    {
        $configs = Config::where('csytid', $request->user()->csytid)->orderBy('nhom')->orderBy('ma_cau_hinh')->get();

        return response()->json([
            'groups' => self::GROUPS,
            'items' => $configs->map($this->forScreen(...)),
        ])->header('Cache-Control', 'private, no-store');
    }

    public function store(Request $request): JsonResponse
    {
        return $this->save($request);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        return $this->save($request, $id);
    }

    private function save(Request $request, ?int $id = null): JsonResponse
    {
        $facility = $request->user()->csytid;
        abort_unless(DB::table('CSYT')->where('id', $facility)->exists(), 403);
        if (is_string($request->input('maCauHinh'))) {
            $request->merge(['maCauHinh' => Str::upper(trim($request->input('maCauHinh')))]);
        }

        try {
            $config = DB::transaction(function () use ($request, $id, $facility) {
                $config = $id === null ? new Config : Config::where('csytid', $facility)->lockForUpdate()->findOrFail($id);
                if ($config->khoa_chinh_sua) {
                    throw ValidationException::withMessages(['maCauHinh' => 'Tham số đã khóa chỉnh sửa.']);
                }

                $unique = Rule::unique('configs', 'ma_cau_hinh')->where('csytid', $facility);
                if ($config->exists) {
                    $unique->ignore($config->id);
                }
                $data = $request->validate([
                    'maCauHinh' => ['required', 'string', 'max:80', 'regex:/^[A-Z0-9_.-]+$/D', $unique],
                    'nhom' => ['required', Rule::in(self::GROUPS)],
                    'tenCauHinh' => ['required', 'string', 'max:255'],
                    'giaTri' => $request->input('maCauHinh') === Config::MANUAL_PRESCRIPTION
                        ? ['required', 'string', Rule::in(['0', '1'])] : ['nullable', 'string', 'max:4000'],
                    'moTa' => ['nullable', 'string', 'max:4000'],
                    'khoaChinhSua' => ['required', 'boolean'],
                ], [
                    'maCauHinh.required' => 'Vui lòng nhập mã cấu hình.',
                    'maCauHinh.regex' => 'Mã cấu hình chỉ dùng chữ không dấu, số, dấu gạch dưới, dấu chấm hoặc dấu gạch ngang.',
                    'maCauHinh.unique' => 'Mã cấu hình đã tồn tại tại cơ sở này.',
                    'tenCauHinh.required' => 'Vui lòng nhập tên cấu hình.',
                    'nhom.in' => 'Nhóm cấu hình không hợp lệ.',
                    'giaTri.in' => 'Kê thuốc thủ công chỉ nhận giá trị 0 hoặc 1.',
                ]);

                $config->fill([
                    'csytid' => $facility, 'ma_cau_hinh' => $data['maCauHinh'], 'nhom' => $data['nhom'],
                    'ten_cau_hinh' => $data['tenCauHinh'], 'gia_tri' => $data['giaTri'] ?? '',
                    'mo_ta' => $data['moTa'] ?? null, 'khoa_chinh_sua' => $data['khoaChinhSua'],
                ])->save();

                return $config;
            }, 3);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['maCauHinh' => 'Mã cấu hình đã tồn tại tại cơ sở này.']);
        }

        return response()->json($this->forScreen($config), $id === null ? 201 : 200);
    }

    /** @return array<string, mixed> */
    private function forScreen(Config $config): array
    {
        return [
            'id' => $config->id, 'nhom' => $config->nhom,
            'maCauHinh' => $config->ma_cau_hinh, 'tenCauHinh' => $config->ten_cau_hinh,
            'giaTri' => $config->gia_tri, 'moTa' => $config->mo_ta ?? '',
            'khoaChinhSua' => $config->khoa_chinh_sua,
        ];
    }
}
