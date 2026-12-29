<?php

namespace Tests\Feature;

use App\Models\Duoc;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class DonBanHangTest extends TestCase
{
    use RefreshDatabase;

    private function stock(int $facility): array
    {
        $group = DB::table('DMC_DUC_MANHOM')->insertGetId(['csytid' => $facility, 'manhom' => 'D', 'tennhom' => 'Thuốc giả lập']);
        $drug = Duoc::create(['csytid' => $facility, 'nhom_id' => $group, 'mathuoc' => 'T01', 'tenthuoc' => 'Mặt hàng kiểm thử',
            'donvi' => 'Hộp', 'gia_ban' => '100.25', 'barcode' => '001000010001']);
        $stock = ['csytid' => $facility, 'MA_THUOC' => $drug->mathuoc, 'SOLUONG' => 4];
        $lot = DB::table('DUC_TONKHO')->insertGetId($stock + ['SOLO' => 'L01', 'HANDUNG' => '2090-01-01']);
        $next = DB::table('DUC_TONKHO')->insertGetId($stock + ['SOLO' => 'L02', 'HANDUNG' => '2091-01-01']);
        $expired = DB::table('DUC_TONKHO')->insertGetId($stock + ['SOLO' => 'HE', 'HANDUNG' => '2020-01-01']);
        $locked = DB::table('DUC_TONKHO')->insertGetId($stock + ['SOLO' => 'LK', 'HANDUNG' => '2090-01-01', 'TRANGTHAI' => false]);

        return [$drug->id, $lot, $next, $expired, $locked];
    }

    private function payload(array $rows, string $total = '200.50'): array
    {
        return ['key' => (string) Str::uuid(), 'rows' => $rows, 'cuahang' => 'Nhà thuốc Phòng khám', 'quay' => 'Quầy thu 01',
            'hinhthuc' => 'Tiền mặt', 'chedo_in' => 'In khổ A5', 'giamgia' => '0.00', 'tien_nhan' => $total, 'thanh_tien' => $total];
    }

    public function test_checkout_and_cancellation_are_scoped_atomic_and_idempotent(): void
    {
        $user = User::factory()->create(['csytid' => 1]);
        $this->actingAs($user);
        [$drug, $lot, $next] = $this->stock(1);
        $this->getJson(route('his.sales.products'))->assertOk()->assertJsonPath('0.barcode', '001000010001')
            ->assertJsonCount(2, '0.batches')->assertJsonPath('0.batches.0.id', $lot);
        $this->assertDatabaseHas('DUC_TONKHO', ['id' => $lot, 'SOLUONG' => 4]);

        $payload = $this->payload([
            ['thuoc_id' => $drug, 'tonkho_id' => $lot, 'soluong' => '1.000'],
            ['thuoc_id' => $drug, 'tonkho_id' => $lot, 'soluong' => '0.500'],
            ['thuoc_id' => $drug, 'tonkho_id' => $next, 'soluong' => '0.500'],
        ], '200.51');
        $url = route('his.sales.store');
        $id = $this->postJson($url, $payload)->assertOk()->json('id');
        $this->postJson($url, $payload)->assertJsonPath('id', $id);
        $this->postJson($url, array_replace($payload, ['khachhang' => 'Thay đổi']))->assertUnprocessable();
        $this->assertDatabaseCount('DUC_DONBAN', 1);
        $this->assertDatabaseCount('DUC_CHITIET_DONBAN', 3);
        $this->assertDatabaseHas('DUC_TONKHO', ['id' => $lot, 'SOLUONG' => '2.500']);
        $this->assertDatabaseHas('DUC_TONKHO', ['id' => $next, 'SOLUONG' => '3.500']);
        $this->getJson(route('his.sales.index', ['cuahang' => $payload['cuahang'], 'quay' => $payload['quay']]))
            ->assertOk()->assertJsonPath('0.id', $id)->assertJsonPath('0.cancelled', false);

        $this->actingAs(User::factory()->create(['csytid' => 2]));
        $this->getJson(route('his.sales.products'))->assertExactJson([]);
        $this->patchJson(route('his.sales.cancel', $id))->assertNotFound();
        $this->get(route('his.sales.print', $id))->assertNotFound();

        $this->actingAs($user);
        DB::table('DUC_TONKHO')->where('id', $lot)->update(['TRANGTHAI' => false]);
        $this->patchJson(route('his.sales.cancel', $id))->assertOk();
        $this->patchJson(route('his.sales.cancel', $id))->assertOk();
        $this->assertDatabaseHas('DUC_TONKHO', ['id' => $lot, 'SOLUONG' => '4.000', 'TRANGTHAI' => false]);
        $this->assertDatabaseHas('DUC_TONKHO', ['id' => $next, 'SOLUONG' => '4.000']);
        $this->get(route('his.sales.print', $id))->assertOk()->assertSee('PHIẾU ĐÃ HỦY');
        $this->assertDatabaseCount('DUC_NHATKY', 2);
    }

    public function test_insufficient_expired_locked_or_foreign_stock_and_stale_price_leave_stock_unchanged(): void
    {
        $this->actingAs(User::factory()->create(['csytid' => 1]));
        [$drug, $lot, $next, $expired, $locked] = $this->stock(1);
        [, $foreign] = $this->stock(2);
        foreach ([$expired, $locked, $foreign] as $unavailable) {
            $this->postJson(route('his.sales.store'), $this->payload([
                ['thuoc_id' => $drug, 'tonkho_id' => $lot, 'soluong' => 1],
                ['thuoc_id' => $drug, 'tonkho_id' => $unavailable, 'soluong' => 1],
            ]))->assertUnprocessable();
        }
        $this->postJson(route('his.sales.store'), $this->payload([
            ['thuoc_id' => $drug, 'tonkho_id' => $next, 'soluong' => 1],
            ['thuoc_id' => $drug, 'tonkho_id' => $lot, 'soluong' => 5],
        ], '601.50'))->assertUnprocessable();
        $this->postJson(route('his.sales.store'), $this->payload([
            ['thuoc_id' => $drug, 'tonkho_id' => $lot, 'soluong' => 1],
        ], '99.00'))->assertUnprocessable();

        $this->assertDatabaseCount('DUC_DONBAN', 0);
        $this->assertDatabaseCount('DUC_CHITIET_DONBAN', 0);
        $this->assertDatabaseHas('DUC_TONKHO', ['id' => $lot, 'SOLUONG' => '4.000']);
        $this->assertDatabaseHas('DUC_TONKHO', ['id' => $next, 'SOLUONG' => '4.000']);
    }
}
