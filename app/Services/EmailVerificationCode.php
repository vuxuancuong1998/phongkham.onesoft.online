<?php

namespace App\Services;

use App\Models\User;
use App\Notifications\EmailVerificationCodeNotification;
use Illuminate\Auth\Events\Verified;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use PragmaRX\Google2FA\Google2FA;

class EmailVerificationCode
{
    public function send(User $user): void
    {
        if ($user->hasVerifiedEmail()) {
            return;
        }

        $totp = new Google2FA;
        $code = $totp->getCurrentOtp($totp->generateSecretKey());
        $key = $this->key($user);
        $expiresAt = now()->addMinutes(5);
        Cache::lock($key.':lock', 10)->block(3, function () use ($key, $code, $expiresAt) {
            Cache::put($key, [
                'digest' => $this->digest($key, $code),
                'attempts' => 0,
                'expires_at' => $expiresAt,
            ], $expiresAt);
        });

        $user->notify(new EmailVerificationCodeNotification($code));
    }

    public function verify(User $user, string $code): bool
    {
        $key = $this->key($user);

        return Cache::lock($key.':lock', 10)->block(3, function () use ($key, $user, $code) {
            $challenge = Cache::get($key);
            if ($challenge === null) {
                return false;
            }

            if (! hash_equals($challenge['digest'], $this->digest($key, $code))) {
                if (++$challenge['attempts'] >= 5) {
                    Cache::forget($key);
                } else {
                    Cache::put($key, $challenge, $challenge['expires_at']);
                }

                return false;
            }

            $verified = DB::transaction(function () use ($user) {
                $current = User::query()->lockForUpdate()->find($user->getKey());
                if (! $current || $current->email !== $user->email) {
                    return null;
                }

                if (! $current->hasVerifiedEmail() && $current->markEmailAsVerified()) {
                    event(new Verified($current));
                }

                return $current->email_verified_at;
            });

            Cache::forget($key);

            if ($verified === null) {
                return false;
            }

            $user->email_verified_at = $verified;

            return true;
        });
    }

    private function key(User $user): string
    {
        return 'email-verification:'.$user->getKey().':'.hash('sha256', $user->email);
    }

    private function digest(string $key, string $code): string
    {
        return hash_hmac('sha256', $key.':'.$code, config('app.key'));
    }
}
