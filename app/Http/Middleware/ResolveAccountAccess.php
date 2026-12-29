<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class ResolveAccountAccess
{
    public const CLINIC_SESSION = 'admin.clinic_id';

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if ($user?->locked_at !== null) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return $request->expectsJson()
                ? response()->json(['message' => 'Tài khoản đã bị khóa.'], 401)
                : to_route('login')->with('status', 'Tài khoản đã bị khóa.');
        }

        if ($user?->is_admin && $clinicId = $request->session()->get(self::CLINIC_SESSION)) {
            $clinic = DB::table('CSYT')->where('id', $clinicId)->first(['id', 'tencsyt']);
            if ($clinic) {
                $request->attributes->set(self::CLINIC_SESSION, $clinic);
                if ($request->is('his/*') && ! $request->isMethodSafe()
                    && (string) $clinic->id !== $request->header('X-CareOne-Clinic')) {
                    $message = 'Phòng khám trong phiên đã thay đổi. Tải lại trang trước khi tiếp tục.';
                    if ($request->expectsJson()) {
                        return response()->json(['message' => $message], 409);
                    }

                    Inertia::flash('toast', ['type' => 'error', 'message' => $message]);

                    return redirect()->route('dashboard', status: 303);
                }
            } else {
                $request->session()->forget(self::CLINIC_SESSION);
            }
        }

        return $next($request);
    }
}
