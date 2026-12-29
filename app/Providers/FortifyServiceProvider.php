<?php

namespace App\Providers;

use App\Actions\Fortify\CreateNewUser;
use App\Actions\Fortify\ResetUserPassword;
use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Laravel\Fortify\Features;
use Laravel\Fortify\Fortify;

class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureActions();
        $this->configureViews();
        $this->configureRateLimiting();

        VerifyEmail::toMailUsing(fn ($user, string $url) => (new MailMessage)
            ->subject('Xác minh email tài khoản phòng khám')
            ->greeting('Xin chào '.$user->name.',')
            ->line('Hãy xác minh địa chỉ email để hoàn tất đăng ký tài khoản.')
            ->action('Xác minh email', $url)
            ->line('Nếu bạn không tạo tài khoản này, bạn có thể bỏ qua email.'));
    }

    /**
     * Configure Fortify actions.
     */
    private function configureActions(): void
    {
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);
        Fortify::createUsersUsing(CreateNewUser::class);
        Fortify::authenticateUsing($this->authenticate(...));
    }

    private function authenticate(Request $request): ?User
    {
        $identifier = self::normalizeIdentifier($request->input(Fortify::username()));
        $provider = Auth::guard(config('fortify.guard'))->getProvider();

        if (preg_match('/^0[1-9][0-9]{8,9}$/D', $identifier)) {
            $accounts = User::query()
                ->whereIn('so_dien_thoai', [$identifier, '+84'.substr($identifier, 1)])
                ->limit(2)->get();
            $user = $accounts->count() === 1 ? $accounts->first() : null;
        } else {
            $user = $provider->retrieveByCredentials([Fortify::username() => $identifier]);
        }

        $credentials = ['password' => $request->input('password')];
        if (! $user instanceof User || ! $provider->validateCredentials($user, $credentials)) {
            return null;
        }

        if (config('hashing.rehash_on_login', true)) {
            $provider->rehashPasswordIfRequired($user, $credentials);
        }

        return $user;
    }

    private static function normalizeIdentifier(mixed $value): string
    {
        $identifier = is_string($value) ? Str::lower(trim($value)) : '';
        if (str_contains($identifier, '@')) {
            return $identifier;
        }

        $phone = str_replace([' ', '.', '-'], '', $identifier);

        return str_starts_with($phone, '+84') ? '0'.substr($phone, 3) : $phone;
    }

    /**
     * Configure Fortify views.
     */
    private function configureViews(): void
    {
        Fortify::loginView(fn (Request $request) => Inertia::render('auth/login', [
            'canResetPassword' => Features::enabled(Features::resetPasswords()),
            'status' => $request->session()->get('status'),
        ]));

        Fortify::resetPasswordView(fn (Request $request) => Inertia::render('auth/reset-password', [
            'email' => $request->email,
            'token' => $request->route('token'),
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]));

        Fortify::requestPasswordResetLinkView(fn (Request $request) => Inertia::render('auth/forgot-password', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::verifyEmailView(fn (Request $request) => Inertia::render('auth/verify-email', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::registerView(fn () => Inertia::render('auth/register', [
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]));

        Fortify::twoFactorChallengeView(fn () => Inertia::render('auth/two-factor-challenge'));

        Fortify::confirmPasswordView(fn () => Inertia::render('auth/confirm-password'));
    }

    /**
     * Configure rate limiting.
     */
    private function configureRateLimiting(): void
    {
        RateLimiter::for('two-factor', function (Request $request) {
            return Limit::perMinute(5)->by($request->session()->get('login.id'));
        });

        RateLimiter::for('login', function (Request $request) {
            $identifier = self::normalizeIdentifier($request->input(Fortify::username()));
            $throttleKey = Str::transliterate($identifier.'|'.$request->ip());

            return Limit::perMinute(5)->by($throttleKey);
        });

        RateLimiter::for('passkeys', function (Request $request) {
            return Limit::perMinute(10)->by(
                ($request->input('credential.id') ?: $request->session()->getId()).'|'.$request->ip(),
            );
        });
    }
}
