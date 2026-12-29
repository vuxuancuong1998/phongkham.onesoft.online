<?php

use App\Jobs\SyncNationalPrescription;
use App\Models\NationalPrescriptionSync;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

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
