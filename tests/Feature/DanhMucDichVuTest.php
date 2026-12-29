<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class DanhMucDichVuTest extends TestCase
{
    use RefreshDatabase;

    public function test_facility_can_configure_groups_and_services_with_unique_codes(): void
    {
        $this->withoutVite();
        $this->actingAs(User::factory()->create(['csytid' => 1]));
        $this->postJson(route('his.catalog.group.store'), ['manhom' => 'xn', 'tennhom' => 'Nhóm mẫu'])
            ->assertRedirect(route('his.cau-hinh-danh-muc', ['loai' => 'nhom']));
        $groupId = DB::table('DMC_MANHOM')->where('csytid', 1)->value('id');
        $this->assertDatabaseHas('DMC_MANHOM', ['id' => $groupId, 'manhom' => 'XN']);
        $this->postJson(route('his.catalog.group.store'), ['manhom' => 'XN', 'tennhom' => 'Trùng mã'])
            ->assertUnprocessable()->assertJsonValidationErrors('manhom');

        $service = [
            'madichvu' => 'DV-01',
            'tendichvu' => 'Dịch vụ mẫu',
            'donvitinh' => 'Lần',
            'gia' => '125000',
            'nhom_id' => $groupId,
            'trangthai' => true,
        ];
        $this->postJson(route('his.catalog.service.store'), $service)
            ->assertRedirect(route('his.cau-hinh-danh-muc', ['loai' => 'dich-vu']));
        $serviceId = DB::table('DMC_DICHVU')->where('csytid', 1)->value('id');
        $this->assertDatabaseHas('DMC_DICHVU', ['id' => $serviceId, 'nhom_id' => $groupId, 'gia' => 125000]);
        $this->patchJson(route('his.catalog.service.update', $serviceId), [...$service, 'trangthai' => false])
            ->assertRedirect();
        $this->assertDatabaseHas('DMC_DICHVU', ['id' => $serviceId, 'trangthai' => 0]);
        $this->get(route('his.cau-hinh-danh-muc'))->assertOk()->assertInertia(
            fn (AssertableInertia $page) => $page->component('his/workspace')
                ->where('section', 'cau-hinh-danh-muc')
                ->where('catalogRows.data.0.tennhom', 'Nhóm mẫu')
                ->where('catalogRows.data.0.trangthai', false)
                ->where('groupOptions.0.id', $groupId),
        );

        $this->actingAs(User::factory()->create(['csytid' => 2]));
        $this->postJson(route('his.catalog.service.store'), $service)
            ->assertUnprocessable()->assertJsonValidationErrors('nhom_id');
        $this->patchJson(route('his.catalog.service.update', $serviceId), $service)->assertNotFound();
    }
}
