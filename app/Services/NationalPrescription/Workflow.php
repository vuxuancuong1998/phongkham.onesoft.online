<?php

namespace App\Services\NationalPrescription;

use App\Models\KhamBenh;
use App\Models\NationalPrescriptionConfig;
use App\Models\NationalPrescriptionDoctor;
use App\Models\NationalPrescriptionSync as Sync;
use App\Models\PhieuThanhToan;
use App\Models\User;
use App\Policies\NationalPrescriptionPolicy;
use App\Repositories\NationalPrescriptionRepository;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use stdClass;

class Workflow
{
    public function __construct(private NationalPrescriptionRepository $orders, private Payload $payload, private NationalPrescriptionPolicy $policy) {}

    public function finalize(User $user, int $id, ?string $signature): void
    {
        $facility = (int) $user->csytid;
        DB::transaction(function () use ($user, $id, $signature, $facility) {
            $order = $this->lockedOrder($user, $id);
            $previous = Sync::where('order_id', $id)->first();
            if ($previous) {
                $this->invalid('Đơn đã được hoàn tất. Dùng thao tác gửi hoặc kiểm tra trạng thái.');
            }
            $config = NationalPrescriptionConfig::where('csytid', $facility)->first();
            if (! $config || ! NationalPrescriptionDoctor::where(['csytid' => $facility, 'user_id' => $user->id])->exists()) {
                $this->invalid('Cần cấu hình cơ sở và thông tin bác sĩ trước khi hoàn tất.');
            }
            $code = $this->code($config, $id);
            if (Sync::where('national_prescription_code', $code)->exists()) {
                $this->invalid('Mã đơn quốc gia đã được dùng.');
            }
            Sync::create([
                'csytid' => $facility, 'order_id' => $id, 'national_prescription_code' => $code,
                'payload' => $this->payload->build($config, $order, $code, $signature),
                'queued_at' => $config->auto_send && config('national_prescription.enabled') ? now() : null,
            ]);
            $this->orders->log($facility, $id, $user->id, 'FINALIZE');
        }, 3);
    }

    public function queue(User $user, int $id, bool $check): void
    {
        if (! config('national_prescription.enabled')) {
            $this->invalid('Kết nối quốc gia đang tắt.');
        }

        DB::transaction(function () use ($user, $id, $check) {
            $this->lockedOrder($user, $id);
            $sync = Sync::where('order_id', $id)->lockForUpdate()->first();
            if (! $sync || ($check && $sync->sync_status !== Sync::UNKNOWN)
                || (! $check && ! in_array($sync->sync_status, [Sync::DRAFT, Sync::FAILED], true))) {
                $this->invalid('Trạng thái hiện tại không hỗ trợ thao tác này.');
            }
            if ($sync->retry_count >= 20 && ! $check) {
                $this->invalid('Đã đạt giới hạn gửi lại. Cần đối soát với đơn vị vận hành.');
            }
            $sync->update($check ? ['check_after' => now()] : ['queued_at' => now()]);
            $this->orders->log($user->csytid, $id, $user->id, $check ? 'REQUEST_LOOKUP' : 'QUEUE');
        }, 3);
    }

    public function change(User $user, int $id, string $action, string $reason): void
    {
        DB::transaction(function () use ($user, $id, $action, $reason) {
            $order = $this->lockedOrder($user, $id);
            PhieuThanhToan::kiemTraChuaThanhToan($order->khambenh_id);
            $sync = Sync::where('order_id', $id)->lockForUpdate()->first();
            if ($sync?->sync_status === Sync::SENT) {
                $sync->update(['sync_status' => Sync::CANCEL_PENDING, 'change_request' => $action,
                    'cancel_reason' => $reason, 'cancel_requested_at' => now(), 'cancelled_by' => $user->id]);
                $this->orders->log($user->csytid, $id, $user->id, 'REQUEST_'.$action);

                return;
            }
            KhamBenh::findOrFail((int) $order->khambenh_id)->kiemTraConMo();
            if ($action !== 'CANCEL' || ($sync && ($sync->sync_status !== Sync::DRAFT || $sync->retry_count > 0))) {
                $this->invalid('Cần xác minh kết quả liên thông trước khi hủy, sửa hoặc thay thế.');
            }
            if (! $sync) {
                // Store the cancellation separately from the local soft-deletion.
                $sync = new Sync(['csytid' => $user->csytid, 'order_id' => $id,
                    'national_prescription_code' => null, 'payload' => []]);
            }
            $sync->fill(['sync_status' => Sync::DRAFT, 'change_request' => 'CANCEL', 'cancel_reason' => $reason,
                'cancel_requested_at' => now(), 'cancelled_at' => now(), 'cancelled_by' => $user->id, 'queued_at' => null])->save();
            DB::table('phieu_chidinh')->where('id', $id)->update(['deleted_at' => now()]);
            $this->orders->log($user->csytid, $id, $user->id, 'CANCEL_LOCAL');
        }, 3);
    }

    /** @return array<string, mixed> */
    public function preview(User $user, int $id): array
    {
        return DB::transaction(function () use ($user, $id) {
            $order = $this->lockedOrder($user, $id);
            $config = NationalPrescriptionConfig::where('csytid', $user->csytid)->first();
            if (! $config) {
                $this->invalid('Chưa cấu hình cơ sở.');
            }

            return $this->payload->build($config, $order, $this->code($config, $id), null, true);
        }, 3);
    }

    private function code(NationalPrescriptionConfig $config, int $id): string
    {
        $serial = base_convert((string) $id, 10, 36);
        if (strlen($serial) > 7) {
            $this->invalid('Mã nội bộ đã vượt giới hạn cấp mã của cấu hình 808.');
        }

        return $config->code_prefix.str_pad($serial, 7, '0', STR_PAD_LEFT).'-c';
    }

    private function lockedOrder(User $user, int $id): stdClass
    {
        $query = $this->orders->orders($user->csytid)->where('p.id', $id)->whereNull('p.deleted_at');
        $order = $query->first(['p.*']);
        abort_unless($order !== null, 404);
        abort_unless($this->policy->manageOrder($user, $order), 403);
        KhamBenh::lockForUpdate()->findOrFail((int) $order->khambenh_id);
        $locked = DB::table('phieu_chidinh')->where('id', $id)->whereNull('deleted_at')->lockForUpdate()->first();
        abort_unless($locked !== null, 404);

        return $locked;
    }

    private function invalid(string $message): never
    {
        throw ValidationException::withMessages(['order' => $message]);
    }
}
