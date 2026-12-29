<?php

namespace App\Jobs;

use App\Models\NationalPrescriptionConfig;
use App\Models\NationalPrescriptionDoctor;
use App\Models\NationalPrescriptionSync as Sync;
use App\Repositories\NationalPrescriptionRepository;
use App\Services\NationalPrescription\Gateway;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\DB;

class SyncNationalPrescription implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 65;

    public int $uniqueFor = 900;

    public function __construct(public int $syncId)
    {
        $this->onConnection('database')->onQueue('national-prescriptions');
    }

    public function uniqueId(): string
    {
        return (string) $this->syncId;
    }

    public function handle(Gateway $gateway, NationalPrescriptionRepository $repository): void
    {
        if (! config('national_prescription.enabled')) {
            return;
        }

        $sync = DB::transaction(function () {
            $entry = Sync::lockForUpdate()->find($this->syncId);
            if (! $entry || $entry->cancelled_at) {
                return null;
            }
            if ($entry->sync_status === Sync::UNKNOWN && $entry->check_after?->lte(now())) {
                $entry->update(['check_after' => now()->addMinutes(15)]);

                return $entry;
            }
            if (! $entry->queued_at || ! in_array($entry->sync_status, [Sync::DRAFT, Sync::FAILED], true)) {
                return null;
            }
            $entry->update(['sync_status' => Sync::SENDING, 'queued_at' => null, 'retry_count' => $entry->retry_count + 1]);

            return $entry;
        }, 3);

        if (! $sync) {
            return;
        }

        $config = NationalPrescriptionConfig::where('csytid', $sync->csytid)->first();
        $order = $repository->orders($sync->csytid)->where('p.id', $sync->order_id)
            ->whereNull('p.deleted_at')->first(['p.nguoi_lap_id']);
        if (! $config || ! $order || ! str_starts_with($sync->national_prescription_code, $config->code_prefix)) {
            $this->finish($sync, $repository, $sync->sync_status === Sync::UNKNOWN ? Sync::UNKNOWN : Sync::FAILED,
                'CONFIG_MISSING', 'Thiếu cấu hình, mã cơ sở đã đổi hoặc đơn không còn hiệu lực.');

            return;
        }

        if (! $this->preflight($sync, $config, $gateway, $repository)) {
            return;
        }

        $doctor = NationalPrescriptionDoctor::where(['csytid' => $sync->csytid, 'user_id' => $order->nguoi_lap_id])->first();
        if (! $doctor?->password || ! $config->lookup_app || ! $config->lookup_key
            || (config('national_prescription.require_signature') && empty($sync->payload['signature']))) {
            $this->finish($sync, $repository, Sync::FAILED, 'CONFIG_INCOMPLETE', 'Thiếu xác thực bác sĩ, quyền tra cứu hoặc chữ ký.');

            return;
        }

        $posted = false;
        try {
            $token = $this->token($gateway, $config, $doctor, $sync, $repository);
            if (! $token) {
                $this->finish($sync, $repository, Sync::FAILED, 'AUTH_FAILED', 'Không xác thực được bác sĩ/cơ sở.');

                return;
            }
            $sync->update(['submitted_at' => now()]);
            $posted = true;
            $response = $gateway->submit($token, $sync->payload);
            if ($response->status() === 401) {
                $posted = false;
                $doctor->update(['token' => null, 'token_expires_at' => null]);
                $repository->log($sync->csytid, $sync->order_id, null, 'TOKEN_EXPIRED', 401);
                $token = $this->token($gateway, $config, $doctor, $sync, $repository);
                if (! $token) {
                    $this->finish($sync, $repository, Sync::FAILED, 'AUTH_FAILED', 'Không làm mới được xác thực bác sĩ.');

                    return;
                }
                $sync->update(['submitted_at' => now()]);
                $posted = true;
                $response = $gateway->submit($token, $sync->payload);
            }

            if ($response->ok() && is_string($response->json('success')) && filled($response->json('success'))) {
                $this->finish($sync, $repository, Sync::SENT, 'SUBMIT_OK', null, 200);
            } elseif (in_array($response->status(), [401, 403, 422], true)) {
                $this->finish($sync, $repository, Sync::FAILED, 'SUBMIT_REJECTED', 'Cổng từ chối đơn hoặc thông tin xác thực. Cần đối soát trước khi gửi lại.', $response->status());
            } else {
                $this->finish($sync, $repository, Sync::UNKNOWN, 'SUBMIT_UNCONFIRMED', 'Cổng chưa trả xác nhận hợp lệ.', $response->status());
            }
        } catch (ConnectionException) {
            $this->finish($sync, $repository, $posted ? Sync::UNKNOWN : Sync::FAILED,
                $posted ? 'SUBMIT_TIMEOUT' : 'AUTH_TIMEOUT', 'Không nhận được phản hồi từ cổng.');
        }
    }

    private function preflight(Sync $sync, NationalPrescriptionConfig $config, Gateway $gateway, NationalPrescriptionRepository $repository): bool
    {
        $unknown = $sync->sync_status === Sync::UNKNOWN;
        if (! $config->lookup_app || ! $config->lookup_key) {
            $this->finish($sync, $repository, $unknown ? Sync::UNKNOWN : Sync::FAILED,
                'LOOKUP_DISABLED', 'Thiếu quyền tra cứu để đối soát.');

            return false;
        }

        try {
            $lookup = $gateway->lookup($config, $sync->national_prescription_code);
        } catch (ConnectionException) {
            $this->finish($sync, $repository, $unknown ? Sync::UNKNOWN : Sync::FAILED,
                'LOOKUP_TIMEOUT', 'Chưa thể đối soát kết quả.');

            return false;
        }

        if ($lookup->ok() && $lookup->json('ma_don_thuoc') === $sync->national_prescription_code) {
            $payload = $sync->payload;
            $samePatient = $lookup->json('ho_ten_benh_nhan') === $payload['ho_ten_benh_nhan']
                && $lookup->json('ngay_sinh_benh_nhan') === $payload['ngay_sinh_benh_nhan'];
            if ($sync->submitted_at && $samePatient) {
                $this->finish($sync, $repository, Sync::SENT, 'LOOKUP_FOUND', null, $lookup->status());
            } else {
                $this->finish($sync, $repository, Sync::UNKNOWN, 'CODE_CONFLICT', 'Mã đã tồn tại trên cổng. Cần đối chiếu thủ công.', $lookup->status());
            }

            return false;
        }
        if ($unknown || ! $lookup->notFound()) {
            $this->finish($sync, $repository, $unknown ? Sync::UNKNOWN : Sync::FAILED,
                'LOOKUP_UNCONFIRMED', 'Chưa xác nhận được kết quả tra cứu.', $lookup->status());

            return false;
        }
        $repository->log($sync->csytid, $sync->order_id, null, 'LOOKUP_BEFORE_SEND', 404);

        return true;
    }

    private function token(Gateway $gateway, NationalPrescriptionConfig $config, NationalPrescriptionDoctor $doctor, Sync $sync, NationalPrescriptionRepository $repository): ?string
    {
        if ($doctor->token && $doctor->token_expires_at?->gt(now()->addMinute())) {
            return $doctor->token;
        }
        $response = $gateway->authenticateDoctor($config, $doctor);
        $repository->log($sync->csytid, $sync->order_id, null, 'DOCTOR_AUTH', $response->status());
        $token = $response->ok() ? $response->json('token') : null;
        if (! is_string($token) || blank($token)) {
            return null;
        }
        $doctor->update(['token' => $token, 'token_expires_at' => now()->addDays(6)]);

        return $token;
    }

    private function finish(Sync $sync, NationalPrescriptionRepository $repository, int $state, string $action, ?string $error = null, ?int $http = null): void
    {
        DB::transaction(function () use ($sync, $repository, $state, $action, $error, $http) {
            $sync->update([
                'sync_status' => $state, 'error_message' => $error,
                'synced_at' => $state === Sync::SENT ? now() : $sync->synced_at,
                'check_after' => $state === Sync::UNKNOWN ? now()->addMinutes(15) : null,
            ]);
            $repository->log($sync->csytid, $sync->order_id, null, $action, $http);
        }, 3);
    }
}
