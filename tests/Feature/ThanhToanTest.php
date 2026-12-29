<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class ThanhToanTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_settles_saved_charges_and_tracks_advances_refunds_and_cancellations(): void
    {
        $this->actingAs(User::factory()->create(['csytid' => 1]));
        $parent = DB::table('trangthai')->insertGetId(['ma_trangthai' => 'VP', 'ten_trangthai' => 'Viện phí']);
        $unpaid = DB::table('trangthai')->insertGetId([
            'ma_trangthai' => 'VP_01', 'ten_trangthai' => 'Chưa thanh toán', 'trangthai_cha' => $parent,
        ]);
        $paid = DB::table('trangthai')->insertGetId([
            'ma_trangthai' => 'VP_02', 'ten_trangthai' => 'Đã thanh toán', 'trangthai_cha' => $parent,
        ]);
        $group = DB::table('DMC_MANHOM')->insertGetId(['csytid' => 1, 'manhom' => 'KB', 'tennhom' => 'Khám bệnh']);
        $fee = DB::table('DMC_DICHVU')->insertGetId([
            'csytid' => 1, 'madichvu' => 'K01', 'tendichvu' => 'Công khám', 'donvitinh' => 'Lần',
            'nhom_id' => $group, 'gia' => '80.50', 'trangthai' => true,
        ]);
        $serviceGroup = DB::table('DMC_MANHOM')->insertGetId(['csytid' => 1, 'manhom' => 'DV', 'tennhom' => 'Dịch vụ']);
        $service = DB::table('DMC_DICHVU')->insertGetId([
            'csytid' => 1, 'madichvu' => 'D01', 'tendichvu' => 'Dịch vụ thử', 'donvitinh' => 'Lần',
            'nhom_id' => $serviceGroup, 'gia' => '20.25', 'trangthai' => true,
        ]);
        $patient = ['requestKey' => (string) Str::uuid(), 'name' => 'Bệnh nhân kiểm thử', 'birthDate' => '1990-01-01', 'gender' => 'Nam', 'congKhamId' => $fee];
        $exam = $this->postJson(route('his.exam.start'), $patient)->assertOk()->json('exam.id');
        $orderPayload = ['requestKey' => (string) Str::uuid(), 'rows' => [['dichvu_id' => $service, 'soluong' => 2]]];
        $order = $this->postJson(route('his.exam.orders.store', [$exam, 'dich_vu']), $orderPayload)->assertOk()->json('id');
        $this->getJson(route('his.billing.index'))->assertOk()->assertJsonPath('visits.0.id', $exam);
        $show = route('his.billing.show', $exam);
        $url = route('his.billing.store', $exam);
        $this->getJson($show)->assertOk()->assertJsonPath('total', '121.00');

        $default = ['paymentType' => 'TIENMAT', 'counter' => 2, 'discount' => '0.00'];
        $advance = $default + ['key' => (string) Str::uuid(), 'type' => 'TAM_UNG', 'amount' => '150.00'];
        $advId = $this->postJson($url, $advance)->assertOk()->json('id');
        $this->postJson($url, $advance)->assertJsonPath('id', $advId);
        $this->postJson($url, array_replace($advance, ['amount' => '151.00']))->assertUnprocessable();

        $settlement = array_replace($default, ['key' => (string) Str::uuid(), 'type' => 'THU_TIEN', 'amount' => '0.00', 'discount' => '1.00', 'reason' => 'Miễn giảm thử']);
        $this->postJson($url, array_replace($settlement, ['amount' => '1.00']))->assertUnprocessable();
        $this->assertDatabaseMissing('khambenh', ['id' => $exam, 'trangthai_id' => $paid]);
        $payment = $this->postJson($url, $settlement)->assertOk()->json('id');
        $this->assertDatabaseHas('khambenh', ['id' => $exam, 'trangthai_id' => $paid]);
        $active = route('his.exam.active-record', $exam);
        $this->getJson($active)->assertOk()->assertJsonPath('exam.id', $exam)
            ->assertJsonPath('patient.name', $patient['name'])->assertJsonPath('exam.statusName', 'Đã thanh toán');
        $this->getJson($show)->assertJsonPath('statusName', 'Đã thanh toán');
        $this->postJson($url, array_replace($settlement, ['key' => (string) Str::uuid()]))->assertUnprocessable();
        $this->patchJson(route('his.exam.orders.update', [$exam, 'dich_vu', $order]), ['rows' => $orderPayload['rows']])->assertUnprocessable();
        $this->get(route('his.billing.print', [$exam, $payment]))->assertOk()->assertSee('PHIẾU THU VIỆN PHÍ')->assertSee('Bệnh nhân kiểm thử');

        $refund = $default + ['key' => (string) Str::uuid(), 'type' => 'HOAN_UNG', 'amount' => '30.00', 'reason' => 'Tạm ứng dư'];
        $this->postJson($url, array_replace($refund, ['amount' => '31.00']))->assertUnprocessable();
        $refundId = $this->postJson($url, $refund)->assertOk()->json('id');
        $this->getJson($show)->assertJsonPath('closed', true)->assertJsonPath('refund', '30.00')->assertJsonPath('discount', '1.00');

        $approve = route('his.billing.approve', [$exam, $refundId]);
        $cancel = route('his.billing.cancel', [$exam, $refundId]);
        $this->patchJson($approve, ['approved' => true])->assertOk();
        $this->patchJson($cancel, ['reason' => 'Thử hủy'])->assertUnprocessable();
        $this->patchJson($approve, ['approved' => false])->assertOk();
        $this->patchJson(route('his.billing.cancel', [$exam, $payment]), ['reason' => 'Sai thứ tự'])->assertUnprocessable();
        $this->patchJson($cancel, ['reason' => 'Thử hủy'])->assertOk();
        $this->get(route('his.billing.print', [$exam, $refundId]))->assertOk()->assertSee('PHIẾU ĐÃ HỦY');
        $this->patchJson(route('his.billing.cancel', [$exam, $payment]), ['reason' => 'Hủy quyết toán'])->assertOk();
        $this->getJson($show)->assertJsonPath('closed', false)->assertJsonPath('refund', '0.00')
            ->assertJsonPath('statusName', 'Chưa thanh toán');
        $this->assertDatabaseHas('khambenh', ['id' => $exam, 'trangthai_id' => $unpaid]);
        $this->getJson($active)->assertOk()->assertJsonPath('exam.id', $exam)
            ->assertJsonPath('patient.name', $patient['name'])->assertJsonPath('exam.statusName', 'Chưa thanh toán');
        $this->patchJson(route('his.exam.orders.update', [$exam, 'dich_vu', $order]), ['rows' => $orderPayload['rows']])->assertOk();
        $this->assertDatabaseCount('phieu_thanhtoan', 3);

        $this->actingAs(User::factory()->create(['csytid' => 2]));
        $this->getJson(route('his.billing.index'))->assertJsonPath('visits', []);
        $this->getJson($show)->assertNotFound();
        $this->getJson($active)->assertNotFound();
        $this->get(route('his.billing.print', [$exam, $payment]))->assertNotFound();
    }
}
