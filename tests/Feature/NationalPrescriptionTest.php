<?php

namespace Tests\Feature;

use App\Jobs\SyncNationalPrescription;
use App\Models\Duoc;
use App\Models\NationalPrescriptionDoctor;
use App\Models\NationalPrescriptionSync as Sync;
use App\Models\User;
use App\Repositories\NationalPrescriptionRepository;
use App\Services\NationalPrescription\Gateway;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

class NationalPrescriptionTest extends TestCase
{
    use RefreshDatabase;

    private function openPrescription(): array
    {
        $this->actingAs(User::factory()->create(['csytid' => 1]));
        $record = $this->postJson(route('his.exam.start'), [
            'requestKey' => (string) Str::uuid(), 'name' => 'Người bệnh giả lập',
            'birthDate' => '1990-01-01', 'gender' => 'Nam', 'address' => 'Địa chỉ giả lập',
        ])->assertOk()->json();
        $exam = $record['exam']['id'];
        $icd = DB::table('DMC_ICD')->insertGetId(['maicd10' => 'TEST', 'tenicd10' => 'Chẩn đoán giả lập']);
        $this->patchJson(route('his.exam.update', $exam), ['primary_icd_id' => $icd, 'secondary_icd_ids' => []])->assertOk();
        $group = DB::table('DMC_DUC_MANHOM')->insertGetId(['csytid' => 1, 'manhom' => 'TH', 'tennhom' => 'Thuốc mẫu']);
        $drug = Duoc::create([
            'csytid' => 1, 'mathuoc' => 'D01', 'tenthuoc' => 'Thuốc giả lập', 'nhom_id' => $group,
            'hoatchat' => 'Hoạt chất giả lập', 'donvi' => 'Viên', 'gia_ban' => 2000,
        ]);
        $this->patchJson(route('his.national.map-drug', $drug->id), ['national_code' => 'DAV-GIALAP'])->assertOk();
        $order = $this->postJson(route('his.exam.orders.store', [$exam, 'thuoc']), [
            'requestKey' => (string) Str::uuid(), 'rows' => [[
                'thuoc_id' => $drug->id, 'duongdung' => 'Đường dùng thử', 'songay' => 1, 'soluong' => 1, 'cachdung' => 'Hướng dẫn giả lập',
            ]],
        ])->assertOk()->json('id');
        $this->putJson(route('his.national.save-config'), [
            'facility_code' => 'CSYT-GIALAP', 'code_prefix' => '12345', 'password' => 'test-facility-secret',
            'lookup_app' => 'app-gia-lap', 'lookup_key' => 'test-lookup-secret', 'treatment_code' => 1, 'auto_send' => true,
        ])->assertOk();
        $this->putJson(route('his.national.save-doctor'), ['doctor_code' => 'BS-GIALAP', 'password' => 'test-doctor-secret'])->assertOk();

        return [$exam, $order];
    }

    private function work(int $id): void
    {
        (new SyncNationalPrescription($id))->handle(app(Gateway::class), app(NationalPrescriptionRepository::class));
    }

    public function test_success_refreshes_an_expired_token_and_does_not_post_duplicate(): void
    {
        config(['national_prescription.enabled' => true]);
        Http::preventStrayRequests();
        [$exam, $order] = $this->openPrescription();
        $doctor = NationalPrescriptionDoctor::firstOrFail();
        $doctor->update(['token' => 'old-token', 'token_expires_at' => now()->addDay()]);
        $this->postJson(route('his.national.finalize', $order), ['ordinary' => true])->assertUnprocessable();
        $this->postJson(route('his.national.finalize', $order), ['ordinary' => true, 'signature' => 'fake-signature'])->assertOk();
        $this->getJson(route('his.national.configuration'))->assertOk()->assertDontSee('test-doctor-secret')->assertDontSee('test-lookup-secret');
        $this->assertNotSame('old-token', $doctor->fresh()->getRawOriginal('token'));
        $this->assertStringNotContainsString('Người bệnh giả lập', Sync::firstOrFail()->getRawOriginal('payload'));

        Http::fake([
            'https://www.donthuocquocgia.vn/api/v1/thong-tin-don-thuoc/*' => Http::response([], 404),
            'https://api.donthuocquocgia.vn/api/auth/dang-nhap-bac-si' => Http::response(['token' => 'fresh-token']),
            'https://api.donthuocquocgia.vn/api/v1/gui-don-thuoc' => Http::sequence()->push([], 401)->push(['success' => 'Gửi đơn thuốc thành công']),
        ]);
        $sync = Sync::firstOrFail();
        $this->work($sync->id);
        $this->work($sync->id);
        Http::assertSentCount(4);
        $this->assertSame(Sync::SENT, $sync->fresh()->sync_status);
        $this->postJson(route('his.national.change', $order), ['action' => 'REPLACE', 'reason' => 'Điều chỉnh giả lập'])->assertOk();
        $this->assertSame(Sync::CANCEL_PENDING, $sync->fresh()->sync_status);
        $this->assertDatabaseHas('phieu_chidinh', ['id' => $order, 'deleted_at' => null]);
        $this->getJson(route('his.exam.orders.show', $exam))->assertJsonPath('orders.0.id', $order);
        $this->actingAs(User::factory()->create(['csytid' => 2]));
        $this->getJson(route('his.national.show', $order))->assertNotFound();
    }

    public function test_timeout_only_reconciles_by_code_and_never_posts_again(): void
    {
        config(['national_prescription.enabled' => true, 'national_prescription.require_signature' => false]);
        [$exam, $order] = $this->openPrescription();
        $this->postJson(route('his.national.finalize', $order), ['ordinary' => true])->assertOk();
        $sync = Sync::firstOrFail();
        $posted = 0;
        $visibleOnPortal = false;
        Http::fake(function ($request) use (&$posted, &$visibleOnPortal, $sync) {
            if (str_ends_with($request->url(), '/dang-nhap-bac-si')) {
                return Http::response(['token' => 'fake-token']);
            }
            if (str_ends_with($request->url(), '/gui-don-thuoc')) {
                $posted++;
                throw new ConnectionException('Fake timeout');
            }

            return $visibleOnPortal ? Http::response([
                'ma_don_thuoc' => $sync->national_prescription_code,
                'ho_ten_benh_nhan' => 'Người bệnh giả lập',
                'ngay_sinh_benh_nhan' => '01/01/1990',
            ]) : Http::response([], 404);
        });

        $this->work($sync->id);
        $this->assertSame(Sync::UNKNOWN, $sync->fresh()->sync_status);
        $this->postJson(route('his.national.queue'), ['ids' => [$order], 'check' => true])->assertJsonPath('accepted.0', $order);
        $this->work($sync->id);
        $this->assertSame(Sync::UNKNOWN, $sync->fresh()->sync_status);
        $this->postJson(route('his.national.queue'), ['ids' => [$order]])->assertJsonPath('accepted', []);
        $visibleOnPortal = true;
        $this->postJson(route('his.national.queue'), ['ids' => [$order], 'check' => true])->assertJsonPath('accepted.0', $order);
        $this->work($sync->id);
        $this->assertSame(Sync::SENT, $sync->fresh()->sync_status);
        $this->assertSame(1, $posted);
    }

    public function test_rejected_order_is_marked_failed_and_local_cancel_stops_pending_work(): void
    {
        config(['national_prescription.enabled' => true, 'national_prescription.require_signature' => false]);
        [$exam, $order] = $this->openPrescription();
        $this->postJson(route('his.national.finalize', $order), ['ordinary' => true])->assertOk();
        $sync = Sync::firstOrFail();
        $this->postJson(route('his.national.change', $order), ['action' => 'CANCEL', 'reason' => 'Hủy trước khi gửi'])->assertOk();
        Http::fake();
        $this->work($sync->id);
        Http::assertNothingSent();
        $this->getJson(route('his.exam.orders.show', $exam))->assertJsonPath('orders', []);

        $next = $this->postJson(route('his.exam.orders.store', [$exam, 'thuoc']), [
            'requestKey' => (string) Str::uuid(), 'rows' => [[
                'thuoc_id' => Duoc::firstOrFail()->id, 'duongdung' => 'Đường dùng thử', 'songay' => 1, 'soluong' => 1, 'cachdung' => 'Dữ liệu giả lập',
            ]],
        ])->assertOk()->json('id');
        Http::fake([
            'https://www.donthuocquocgia.vn/api/v1/thong-tin-don-thuoc/*' => Http::response([], 404),
            'https://api.donthuocquocgia.vn/api/auth/dang-nhap-bac-si' => Http::response(['token' => 'fake-token']),
            'https://api.donthuocquocgia.vn/api/v1/gui-don-thuoc' => Http::response([], 422),
        ]);
        $this->postJson(route('his.national.finalize', $next), ['ordinary' => true])->assertOk();
        $entry = Sync::where('order_id', $next)->firstOrFail();
        $this->work($entry->id);
        $this->assertSame(Sync::FAILED, $entry->fresh()->sync_status);
    }
}
