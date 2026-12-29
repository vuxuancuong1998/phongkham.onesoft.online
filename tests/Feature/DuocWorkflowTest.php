<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Tests\TestCase;

class DuocWorkflowTest extends TestCase
{
    use RefreshDatabase;

    private function taoThuocKiemThu(array $attributes = []): int
    {
        return $this->postJson(route('his.duoc.catalog.store'), array_replace([
            'maTvt' => 'TVT-001', 'tenTvt' => 'Thuốc kiểm thử', 'nhomId' => 'default-TANDUOC',
            'donVi' => 'Hộp', 'trangThai' => 'Đang hoạt động', 'giaNhap' => '1250.50',
            'giaBan' => '2000.00', 'ngayQd' => '01/03/2026',
        ], $attributes))->assertOk()->json('id');
    }

    public function test_catalogue_persists_records_and_scopes_them_to_the_facility(): void
    {
        $user = User::factory()->create(['csytid' => 1]);
        $this->actingAs($user);
        $id = $this->taoThuocKiemThu();
        $catalog = $this->getJson(route('his.duoc.catalog.index'))->assertOk()
            ->assertJsonPath('items.0.giaNhap', 1250.5)
            ->assertJsonPath('items.0.ngayQd', '01/03/2026')
            ->assertJsonPath('logs.0.hanhDong', 'Thêm mới');
        $this->patchJson(route('his.duoc.catalog.update', $id), [
            'maTvt' => 'TVT-001', 'tenTvt' => 'Thuốc đã đổi tên', 'nhomId' => $catalog->json('items.0.nhomId'),
            'donVi' => 'Hộp', 'trangThai' => 'Ngừng hoạt động',
        ])->assertOk();
        $this->getJson(route('his.duoc.receipt.drugs'))->assertExactJson([]);
        $this->actingAs(User::factory()->create(['csytid' => 2]));
        $this->getJson(route('his.duoc.catalog.index'))->assertJsonPath('items', []);
        $this->deleteJson(route('his.duoc.catalog.destroy'), ['ids' => [$id]])->assertNotFound();
        $this->actingAs($user);
        $this->deleteJson(route('his.duoc.catalog.destroy'), ['ids' => [$id]])->assertJsonPath('deleted', 1);
    }

    public function test_receipt_is_idempotent_and_rolls_back_conflicting_batches(): void
    {
        $this->actingAs(User::factory()->create(['csytid' => 1]));
        $id = $this->taoThuocKiemThu();
        $line = ['thuoc_id' => $id, 'soluong' => '2.125', 'solo' => 'L01', 'handung' => '2028-01-01'];
        $payload = ['khoa_yeucau' => (string) Str::uuid(), 'rows' => [$line, $line]];
        $receipt = $this->postJson(route('his.duoc.receipt.store'), $payload)->assertOk()->json('id');
        $this->postJson(route('his.duoc.receipt.store'), $payload)->assertJsonPath('id', $receipt);
        $this->postJson(route('his.duoc.receipt.store'), array_replace($payload, ['rows' => [$line]]))->assertConflict();
        $this->assertDatabaseCount('DUC_PHIEUNHAP', 1);
        $this->assertDatabaseCount('DUC_CHITIET_PHIEUNHAP', 2);
        $this->assertDatabaseHas('DUC_CHITIET_PHIEUNHAP', ['phieu_id' => $receipt, 'gia_nhap' => 1250.50]);
        $this->getJson(route('his.duoc.stock.index'))->assertJsonPath('0.tonKho', 4.25);

        $this->postJson(route('his.duoc.receipt.store'), [
            'khoa_yeucau' => (string) Str::uuid(),
            'rows' => [array_replace($line, ['solo' => 'L02']), array_replace($line, ['handung' => '2027-01-01'])],
        ])->assertUnprocessable();
        $this->assertDatabaseCount('DUC_PHIEUNHAP', 1);
        $this->assertDatabaseCount('DUC_TONKHO', 1);
        $this->deleteJson(route('his.duoc.catalog.destroy'), ['ids' => [$id]])->assertUnprocessable();
    }

    public function test_stock_adjustment_and_lock_respect_the_facility(): void
    {
        $user = User::factory()->create(['csytid' => 1]);
        $this->actingAs($user);
        $id = $this->taoThuocKiemThu();
        $line = ['thuoc_id' => $id, 'soluong' => 2, 'solo' => 'L01', 'handung' => '2028-01-01'];
        $this->postJson(route('his.duoc.receipt.store'), ['khoa_yeucau' => (string) Str::uuid(), 'rows' => [$line]])->assertOk();
        $batch = $this->getJson(route('his.duoc.stock.index'))->assertOk()->json('0.id');
        $this->actingAs(User::factory()->create(['csytid' => 2]));
        $this->getJson(route('his.duoc.stock.index'))->assertExactJson([]);
        $this->patchJson(route('his.duoc.stock.status', $batch), ['da_khoa' => true])->assertNotFound();
        $this->actingAs($user);
        $change = ['soluong' => '3.125', 'ton_hien_tai' => 2, 'lydo' => 'Kiểm kê'];
        $this->patchJson(route('his.duoc.stock.update', $batch), $change)->assertOk();
        $this->patchJson(route('his.duoc.stock.update', $batch), $change)->assertUnprocessable();
        $this->patchJson(route('his.duoc.stock.status', $batch), ['da_khoa' => true])->assertOk();
        $this->postJson(route('his.duoc.receipt.store'), ['khoa_yeucau' => (string) Str::uuid(), 'rows' => [$line]])->assertUnprocessable();
        $this->getJson(route('his.duoc.stock.index'))->assertJsonPath('0.tonKho', 3.125)->assertJsonPath('0.daKhoa', true);
        $this->assertDatabaseHas('DUC_NHATKY', ['hanhdong' => 'Chỉnh tồn', 'madoituong' => (string) $batch]);
    }

    public function test_csv_preview_leaves_stock_unchanged(): void
    {
        $this->actingAs(User::factory()->create(['csytid' => 1]));
        $id = $this->taoThuocKiemThu();
        $file = UploadedFile::fake()->createWithContent('nhap.csv', "Mã thuốc,Số lượng,Số lô,Hạn dùng\nTVT-001,2.125,L01,01/01/2028");
        $this->post(route('his.duoc.receipt.import'), ['tep' => $file], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('0.drug.id', $id)->assertJsonPath('0.soLuong', 2.125)->assertJsonPath('0.hanDung', '2028-01-01');
        $this->assertDatabaseCount('DUC_TONKHO', 0);
    }

    public function test_xlsx_preview_reads_shared_strings_and_dates(): void
    {
        $this->actingAs(User::factory()->create(['csytid' => 1]));
        $id = $this->taoThuocKiemThu();
        $temp = tempnam(sys_get_temp_dir(), 'his-test-');
        $path = $temp.'.zip';

        try {
            $archive = new \PharData($path);
            $archive['xl/sharedStrings.xml'] = <<<'XML'
                <sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
                    <si><t>Mã thuốc</t></si><si><t>Số lượng</t></si><si><t>Số lô</t></si><si><t>Hạn dùng</t></si><si><t>TVT-001</t></si>
                </sst>
                XML;
            $archive['xl/worksheets/sheet1.xml'] = <<<'XML'
                <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>
                    <row><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c></row>
                    <row><c r="A2" t="s"><v>4</v></c><c r="B2"><v>2.125</v></c><c r="C2" t="inlineStr"><is><t>L01</t></is></c><c r="D2"><v>46753</v></c></row>
                </sheetData></worksheet>
                XML;
            $file = UploadedFile::fake()->createWithContent('nhap.xlsx', file_get_contents($path));
            $this->post(route('his.duoc.receipt.import'), ['tep' => $file], ['Accept' => 'application/json'])
                ->assertOk()->assertJsonPath('0.drug.id', $id)->assertJsonPath('0.soLuong', 2.125)
                ->assertJsonPath('0.soLo', 'L01')->assertJsonPath('0.hanDung', '2028-01-01');
            $this->assertDatabaseCount('DUC_TONKHO', 0);
        } finally {
            unset($archive);
            if (is_file($path)) {
                unlink($path);
            }
            unlink($temp);
        }
    }
}
