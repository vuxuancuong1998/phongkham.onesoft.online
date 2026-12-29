<?php

namespace Tests\Feature;

use App\Models\Duoc;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class DanhMucDuocTest extends TestCase
{
    use RefreshDatabase;

    public function test_drug_codes_can_be_generated_or_entered_manually_and_link_to_stock(): void
    {
        config(['duoc.tu_sinh_ma_thuoc' => true, 'duoc.tien_to_ma_thuoc' => 'DUC-']);
        $group = DB::table('DMC_DUC_MANHOM')->insertGetId(['csytid' => 1, 'manhom' => 'MAU', 'tennhom' => 'Nhóm mẫu']);
        $details = ['csytid' => 1, 'tenthuoc' => 'Thuốc mẫu', 'nhom_id' => $group, 'donvi' => 'Viên'];
        $automatic = Duoc::create($details);
        $manual = Duoc::create($details + ['mathuoc' => 'MAU-01', 'barcode' => '001234', 'vat_nhap' => 10]);

        $this->assertStringStartsWith('DUC-', $automatic->mathuoc);
        $this->assertSame('MAU-01', $manual->mathuoc);
        $this->assertSame('001234', $manual->barcode);
        DB::table('DUC_TONKHO')->insert([
            'csytid' => 1, 'MA_THUOC' => 'MAU-01', 'SOLUONG' => 10, 'SOLO' => 'LO-01', 'HANDUNG' => '2030-12-31',
        ]);

        $manual->update(['mathuoc' => 'MAU-02']);
        $this->assertDatabaseHas('DUC_TONKHO', ['csytid' => 1, 'MA_THUOC' => 'MAU-02', 'SOLO' => 'LO-01']);

        config(['duoc.tu_sinh_ma_thuoc' => false]);
        $this->expectException(ValidationException::class);
        Duoc::create($details);
    }

    public function test_stock_cannot_link_to_a_drug_from_another_facility(): void
    {
        $group = DB::table('DMC_DUC_MANHOM')->insertGetId(['csytid' => 1, 'manhom' => 'MAU', 'tennhom' => 'Nhóm mẫu']);
        Duoc::create(['csytid' => 1, 'mathuoc' => 'MAU-01', 'tenthuoc' => 'Thuốc mẫu', 'nhom_id' => $group, 'donvi' => 'Viên']);

        $this->expectException(QueryException::class);
        DB::table('DUC_TONKHO')->insert([
            'csytid' => 2, 'MA_THUOC' => 'MAU-01', 'SOLUONG' => 10, 'SOLO' => 'LO-01', 'HANDUNG' => '2030-12-31',
        ]);
    }
}
