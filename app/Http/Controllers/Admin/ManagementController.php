<?php

namespace App\Http\Controllers\Admin;

use App\Concerns\PasswordValidationRules;
use App\Http\Controllers\Controller;
use App\Http\Middleware\ResolveAccountAccess;
use App\Models\BenhNhan;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class ManagementController extends Controller
{
    use PasswordValidationRules;

    public function index(Request $request, string $section = 'accounts'): Response
    {
        $input = $request->validate([
            'q' => ['nullable', 'string', 'max:120'],
            'clinic' => ['nullable', 'integer', 'exists:CSYT,id'],
        ]);
        $keyword = trim($input['q'] ?? '');
        $clinicId = isset($input['clinic']) ? (int) $input['clinic'] : null;
        $like = '%'.$keyword.'%';

        $query = match ($section) {
            'accounts' => DB::table('users as u')->leftJoin('CSYT as c', 'c.id', '=', 'u.csytid')
                ->select('u.id', 'u.name', 'u.email', 'u.so_dien_thoai', 'u.email_verified_at', 'u.locked_at', 'u.is_admin', 'c.tencsyt')
                ->when($clinicId, fn ($query) => $query->where('u.csytid', $clinicId))
                ->when($keyword !== '', fn ($query) => $query->where(fn ($q) => $q
                    ->where('u.name', 'like', $like)->orWhere('u.email', 'like', $like)->orWhere('u.so_dien_thoai', 'like', $like)))
                ->orderByDesc('u.id'),
            'clinics' => DB::table('CSYT as c')
                ->select('c.id', 'c.tencsyt', 'c.diachi', 'c.email', 'c.sodienthoai')
                ->selectSub(DB::table('users')->selectRaw('count(*)')->whereColumn('users.csytid', 'c.id'), 'accounts_count')
                ->selectSub(DB::table('DMC_BENHNHAN as b')->selectRaw('count(*)')->whereColumn('b.csytid', 'c.id'), 'patients_count')
                ->when($keyword !== '', fn ($query) => $query->where(fn ($q) => $q->where('c.tencsyt', 'like', $like)->orWhere('c.diachi', 'like', $like)))
                ->orderBy('c.tencsyt')->orderBy('c.id'),
            'patients' => DB::table('DMC_BENHNHAN as b')->leftJoin('CSYT as c', 'c.id', '=', 'b.csytid')
                ->select('b.id', 'b.tenbenhnhan', 'b.ngaysinh', 'b.gioitinhid', 'c.tencsyt')
                ->when($clinicId, fn ($query) => $query->where('b.csytid', $clinicId))
                ->when($keyword !== '', fn ($query) => $query->where(fn ($q) => $q->where('b.tenbenhnhan', 'like', $like)
                    ->when(preg_match('/^(?:BN)?[0-9]+$/iD', $keyword), fn ($q) => $q->orWhere('b.id', (int) preg_replace('/^BN/i', '', $keyword)))))
                ->orderByDesc('b.id'),
            default => abort(404),
        };

        return Inertia::render('admin/index', [
            'section' => $section,
            'filters' => ['q' => $keyword, 'clinic' => $clinicId],
            'clinics' => $section === 'clinics' ? [] : DB::table('CSYT')->orderBy('tencsyt')->get(['id', 'tencsyt']),
            'records' => $query->paginate(25)->withQueryString()->through(function ($row) use ($section) {
                if ($section === 'patients') {
                    $row->code = 'BN'.str_pad((string) $row->id, 6, '0', STR_PAD_LEFT);
                    $row->gender = BenhNhan::GENDERS[$row->gioitinhid] ?? null;
                }

                return $row;
            }),
        ]);
    }

    public function account(User $account): Response
    {
        return Inertia::render('admin/detail', [
            'kind' => 'account',
            'record' => $account->only('id', 'name', 'email', 'email_verified_at', 'so_dien_thoai', 'is_admin', 'locked_at', 'created_at'),
            'clinic' => DB::table('CSYT')->where('id', $account->csytid)->first(['id', 'tencsyt']),
        ]);
    }

    public function clinic(int $clinic): Response
    {
        return Inertia::render('admin/detail', [
            'kind' => 'clinic',
            'record' => $this->findClinic($clinic),
            'accountsCount' => DB::table('users')->where('csytid', $clinic)->count(),
            'patientsCount' => DB::table('DMC_BENHNHAN')->where('csytid', $clinic)->count(),
        ]);
    }

    public function enter(Request $request, int $clinic): RedirectResponse
    {
        $this->findClinic($clinic);
        $request->session()->put(ResolveAccountAccess::CLINIC_SESSION, $clinic);
        Log::notice('Admin entered clinic', ['admin_id' => $request->user()->id, 'clinic_id' => $clinic]);

        return to_route('dashboard');
    }

    public function leave(Request $request): RedirectResponse
    {
        $request->session()->forget(ResolveAccountAccess::CLINIC_SESSION);

        return to_route('admin.index', ['section' => 'clinics']);
    }

    public function lock(Request $request, User $account): RedirectResponse
    {
        $data = $request->validate(['locked' => ['required', 'boolean']]);
        DB::transaction(function () use ($account, $data) {
            $target = User::query()->lockForUpdate()->findOrFail($account->id);
            abort_if($target->is_admin, 403);

            if ($data['locked']) {
                $target->forceFill(['locked_at' => $target->locked_at ?? now(), 'remember_token' => Str::random(60)])->save();
                $this->revokeSessions($target);
            } else {
                $target->forceFill(['locked_at' => null])->save();
            }
        });
        Log::notice('Admin changed account lock', ['admin_id' => $request->user()->id, 'account_id' => $account->id, 'locked' => $data['locked']]);

        return $this->feedback($data['locked'] ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.');
    }

    public function resetPassword(Request $request, User $account): RedirectResponse
    {
        abort_if($account->is_admin, 403);
        $data = $request->validate(['password' => $this->passwordRules()], [
            'password.required' => 'Vui lòng nhập mật khẩu mới.',
            'password.confirmed' => 'Mật khẩu xác nhận không khớp.',
        ]);
        DB::transaction(function () use ($account, $data) {
            $target = User::query()->lockForUpdate()->findOrFail($account->id);
            abort_if($target->is_admin, 403);

            $target->forceFill([
                'password' => $data['password'],
                'remember_token' => Str::random(60),
            ])->save();
            Password::deleteToken($target);
            $this->revokeSessions($target);
        });
        Log::notice('Admin reset account password', ['admin_id' => $request->user()->id, 'account_id' => $account->id]);

        return $this->feedback('Đã cập nhật mật khẩu.');
    }

    private function revokeSessions(User $user): void
    {
        if (config('session.driver') === 'database') {
            DB::connection(config('session.connection'))->table(config('session.table'))->where('user_id', $user->id)->delete();
        }
    }

    private function findClinic(int $id): object
    {
        return DB::table('CSYT')->where('id', $id)->first(['id', 'tencsyt', 'diachi', 'email', 'sodienthoai', 'created_at'])
            ?? abort(404);
    }

    private function feedback(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return back();
    }
}
