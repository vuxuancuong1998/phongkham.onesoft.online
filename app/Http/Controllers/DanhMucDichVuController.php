<?php

namespace App\Http\Controllers;

use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Unique;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class DanhMucDichVuController extends Controller
{
    public function index(Request $request): Response
    {
        $facility = $this->facility($request);
        $groups = DB::table('DMC_MANHOM')->where('csytid', $facility)->orderBy('manhom');
        $isServiceRoute = $request->routeIs('his.danh-muc-dich-vu');
        $tab = ! $isServiceRoute && $request->query('loai') === 'nhom' ? 'nhom' : 'dich-vu';
        $services = DB::table('DMC_DICHVU as dv')
            ->where('dv.csytid', $facility)
            ->join('DMC_MANHOM as nhom', function ($join) {
                $join->on('nhom.id', '=', 'dv.nhom_id')->on('nhom.csytid', '=', 'dv.csytid');
            })
            ->orderBy('dv.madichvu')
            ->select(['dv.id', 'dv.madichvu', 'dv.tendichvu', 'dv.donvitinh', 'dv.gia', 'dv.nhom_id', 'dv.trangthai', 'nhom.tennhom']);

        return Inertia::render('his/workspace', [
            'section' => $isServiceRoute ? 'danh-muc-dich-vu' : 'cau-hinh-danh-muc',
            'catalogTab' => $tab,
            'catalogRows' => $tab === 'nhom'
                ? $groups->paginate(20, ['id', 'manhom', 'tennhom'])->appends(['loai' => 'nhom'])
                : $services->paginate(20)->appends(['loai' => 'dich-vu'])
                    ->through(fn ($row) => [...(array) $row, 'trangthai' => (bool) $row->trangthai]),
            'groupOptions' => $tab === 'dich-vu' ? $groups->get(['id', 'manhom', 'tennhom']) : [],
        ]);
    }

    public function saveGroup(Request $request, ?int $id = null): RedirectResponse
    {
        $facility = $this->facility($request);
        $table = 'DMC_MANHOM';
        $code = $this->codeRule($table, 'manhom', $facility, $id);
        $this->normalizeCode($request, 'manhom');
        $values = $request->validate([
            'manhom' => ['required', 'string', 'max:30', $code],
            'tennhom' => ['required', 'string', 'max:150'],
        ], ['manhom.unique' => 'Mã nhóm đã tồn tại.']);

        $this->saveRow($table, 'manhom', $facility, $id, $values);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Đã lưu nhóm dịch vụ.']);

        return to_route('his.cau-hinh-danh-muc', ['loai' => 'nhom']);
    }

    public function saveService(Request $request, ?int $id = null): RedirectResponse
    {
        $facility = $this->facility($request);
        $table = 'DMC_DICHVU';
        $code = $this->codeRule($table, 'madichvu', $facility, $id);
        $this->normalizeCode($request, 'madichvu');
        $values = $request->validate([
            'madichvu' => ['required', 'string', 'max:30', $code],
            'tendichvu' => ['required', 'string', 'max:255'],
            'donvitinh' => ['required', 'string', 'max:50'],
            'gia' => ['required', 'numeric', 'decimal:0,2', 'between:0,9999999999999.99'],
            'nhom_id' => ['required', 'integer', Rule::exists('DMC_MANHOM', 'id')->where('csytid', $facility)],
            'trangthai' => ['required', 'boolean'],
        ], [
            'madichvu.unique' => 'Mã dịch vụ đã tồn tại.',
            'nhom_id.exists' => 'Nhóm dịch vụ không hợp lệ.',
        ]);

        $this->saveRow($table, 'madichvu', $facility, $id, $values);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Đã lưu dịch vụ.']);

        return to_route('his.cau-hinh-danh-muc', ['loai' => 'dich-vu']);
    }

    private function facility(Request $request): int
    {
        $facility = $request->user()->getAttribute('csytid');
        abort_if($facility === null, 403);

        return (int) $facility;
    }

    private function normalizeCode(Request $request, string $field): void
    {
        $code = $request->input($field);
        if (is_string($code)) {
            $request->merge([$field => Str::upper(trim($code))]);
        }
    }

    private function codeRule(string $table, string $column, int $facility, ?int $id): Unique
    {
        $rule = Rule::unique($table, $column)->where('csytid', $facility);
        if ($id !== null) {
            abort_unless(DB::table($table)->where('csytid', $facility)->where('id', $id)->exists(), 404);
            $rule->ignore($id);
        }

        return $rule;
    }

    /** @param array<string, mixed> $values */
    private function saveRow(string $table, string $codeField, int $facility, ?int $id, array $values): void
    {
        $values['ngaycapnhat'] = now();
        try {
            if ($id === null) {
                DB::table($table)->insert($values + ['csytid' => $facility, 'ngaytao' => now()]);
            } else {
                DB::table($table)->where('csytid', $facility)->where('id', $id)->update($values);
            }
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages([$codeField => 'Mã đã tồn tại.']);
        }
    }
}
