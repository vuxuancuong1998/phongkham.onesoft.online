<?php

namespace App\Http\Controllers;

use App\Services\EmailVerificationCode;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;

class EmailVerificationController extends Controller
{
    public function notice(Request $request): Response|RedirectResponse
    {
        if ($request->user()->hasVerifiedEmail()) {
            return redirect()->intended(route('dashboard', absolute: false));
        }

        return Inertia::render('auth/verify-email', [
            'status' => $request->session()->get('status'),
        ]);
    }

    public function verify(Request $request, EmailVerificationCode $codes): RedirectResponse
    {
        $user = $request->user();
        if (! $user->hasVerifiedEmail()) {
            $data = $request->validate(['code' => ['required', 'string', 'regex:/^[0-9]{6}$/D']], [
                'code.required' => 'Vui lòng nhập mã xác minh.',
                'code.regex' => 'Mã xác minh gồm 6 chữ số.',
            ]);

            if (! $codes->verify($user, $data['code'])) {
                throw ValidationException::withMessages([
                    'code' => 'Mã không đúng hoặc đã hết hạn. Bạn có thể yêu cầu gửi mã mới.',
                ]);
            }

            $request->session()->regenerate();
        }

        return redirect()->intended(route('dashboard', absolute: false));
    }

    public function send(Request $request, EmailVerificationCode $codes): RedirectResponse
    {
        if ($request->user()->hasVerifiedEmail()) {
            return redirect()->intended(route('dashboard', absolute: false));
        }

        try {
            $codes->send($request->user());
        } catch (TransportExceptionInterface $exception) {
            report($exception);

            return back()->with('status', 'verification-code-failed');
        }

        return back()->with('status', 'verification-code-sent');
    }
}
