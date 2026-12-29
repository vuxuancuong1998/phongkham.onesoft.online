<?php

use App\Jobs\SyncNationalPrescription;
use App\Models\NationalPrescriptionSync;
use App\Models\User;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('careone:admin {email}', function (string $email) {
    $user = User::query()->where('email', strtolower(trim($email)))->first();
    if (! $user || ! $user->hasVerifiedEmail() || $user->locked_at !== null) {
        $this->error('Chọn tài khoản đang hoạt động và đã xác minh email.');

        return 1;
    }

    $user->forceFill(['is_admin' => true])->save();
    $this->info('Đã cấp quyền quản trị CareOne.');

    return 0;
})->purpose('Cấp quyền quản trị cho tài khoản CareOne đã xác minh');

Schedule::call(function () {
    if (! config('national_prescription.enabled')) {
        return;
    }

    $syncs = NationalPrescriptionSync::query();
    (clone $syncs)->where('sync_status', NationalPrescriptionSync::SENDING)->where('updated_at', '<', now()->subMinutes(10))
        ->update(['sync_status' => NationalPrescriptionSync::UNKNOWN, 'check_after' => now(), 'error_message' => 'Worker bị gián đoạn. Cần đối soát.']);
    $syncs->where(function ($query) {
        $query->whereIn('sync_status', [NationalPrescriptionSync::DRAFT, NationalPrescriptionSync::FAILED])->whereNotNull('queued_at')
            ->orWhere(fn ($lookup) => $lookup->where('sync_status', NationalPrescriptionSync::UNKNOWN)->where('check_after', '<=', now()));
    })->whereNull('cancelled_at')->orderBy('updated_at')->limit(100)->pluck('id')
        ->each(fn ($id) => SyncNationalPrescription::dispatch($id));
})->name('national-prescription-dispatch')->everyMinute()->withoutOverlapping();
