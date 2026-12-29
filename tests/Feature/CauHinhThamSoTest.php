<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class CauHinhThamSoTest extends TestCase
{
    use RefreshDatabase;

    public function test_configs_are_persisted_locked_and_scoped_to_the_authenticated_facility(): void
    {
        $facility = DB::table('CSYT')->insertGetId(['tencsyt' => 'Cơ sở A']);
        $other = DB::table('CSYT')->insertGetId(['tencsyt' => 'Cơ sở B']);
        $firstUser = User::factory()->create(['csytid' => $facility]);
        $secondUser = User::factory()->create(['csytid' => $other]);
        $input = [
            'nhom' => 'Hệ thống & Chữ ký số', 'maCauHinh' => 'his_example',
            'tenCauHinh' => 'Tham số kiểm thử', 'giaTri' => '0', 'khoaChinhSua' => false,
        ];

        $this->getJson(route('his.parameters.index'))->assertUnauthorized();
        $this->actingAs($firstUser);
        $id = $this->postJson(route('his.parameters.store'), $input + ['csytid' => $other])
            ->assertCreated()->assertJsonPath('maCauHinh', 'HIS_EXAMPLE')->assertJsonPath('giaTri', '0')->json('id');
        $this->assertDatabaseHas('configs', ['id' => $id, 'csytid' => $facility]);
        $this->postJson(route('his.parameters.store'), $input)->assertUnprocessable()->assertJsonValidationErrors('maCauHinh');
        $this->patchJson(route('his.parameters.update', $id), array_replace($input, ['giaTri' => '1', 'khoaChinhSua' => true]))
            ->assertOk()->assertJsonPath('khoaChinhSua', true);
        $this->patchJson(route('his.parameters.update', $id), $input)->assertUnprocessable();

        $this->actingAs($secondUser);
        $this->getJson(route('his.parameters.index'))->assertJsonPath('items', []);
        $this->patchJson(route('his.parameters.update', $id), $input)->assertNotFound();
        $this->postJson(route('his.parameters.store'), $input)->assertCreated();
        $this->getJson(route('his.parameters.index'))->assertJsonCount(1, 'items')->assertJsonPath('items.0.giaTri', '0');

        $this->actingAs($firstUser);
        $this->getJson(route('his.parameters.index'))->assertJsonCount(1, 'items')->assertJsonPath('items.0.giaTri', '1');
    }
}
