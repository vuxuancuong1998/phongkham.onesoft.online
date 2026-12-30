<?php

namespace Tests\Feature;

use App\Models\Config;
use App\Models\Duoc;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class ChiDinhKhamBenhTest extends TestCase
{
    use RefreshDatabase;

    public function test_manual_prescription_uses_facility_setting_and_calculates_saved_prices(): void
    {
        $facility = DB::table('CSYT')->insertGetId(['tencsyt' => 'Phòng khám minh họa']);
        $doctor = User::factory()->create(['csytid' => $facility]);
        $exam = $this->actingAs($doctor)->postJson(route('his.exam.start'), [
            'requestKey' => (string) Str::uuid(), 'name' => 'Bệnh nhân minh họa',
            'birthDate' => '1990-01-01', 'gender' => 'Nam',
        ])->assertOk()->json('exam.id');
        $storeUrl = route('his.exam.orders.store', ['exam' => $exam, 'type' => 'thuoc']);
        $payload = [
            'requestKey' => (string) Str::uuid(),
            'rows' => [
                ['thuoc_id' => null, 'tenthuoc' => 'Thuốc minh họa A', 'dongia' => '1000.25', 'soluong' => '1.5',
                    'duongdung' => 'Uống', 'songay' => 1, 'cachdung' => 'Theo đơn đã kê'],
                ['tenthuoc' => 'Thuốc minh họa B', 'dongia' => '2000', 'soluong' => '2',
                    'duongdung' => 'Uống', 'songay' => 2, 'cachdung' => 'Theo đơn đã kê'],
            ],
        ];
        $this->postJson($storeUrl, $payload)->assertUnprocessable()->assertJsonValidationErrors('rows.0.thuoc_id');
        Config::initializeManualPrescription($facility);
        Config::where('csytid', $facility)->where('ma_cau_hinh', Config::MANUAL_PRESCRIPTION)->update(['gia_tri' => '1']);

        $order = $this->postJson($storeUrl, $payload)->assertOk()->json('id');
        $this->assertDatabaseHas('chitiet_chidinh_thuoc', [
            'phieu_id' => $order, 'thuoc_id' => null, 'tenthuoc' => 'Thuốc minh họa A', 'dongia' => 1000.25, 'thanhtien' => 1500.38,
        ]);
        $this->getJson(route('his.exam.orders.show', $exam))->assertOk()
            ->assertJsonPath('manualPrescription', true)->assertJsonCount(0, 'drugCatalog')
            ->assertJsonPath('costs.drugs', '5500.38');

        $payload['rows'][0]['dongia'] = '2000';
        $this->patchJson(route('his.exam.orders.update', ['exam' => $exam, 'type' => 'thuoc', 'order' => $order]), [
            'rows' => $payload['rows'],
        ])->assertOk();
        $this->getJson(route('his.exam.orders.show', $exam))->assertOk()->assertJsonPath('costs.drugs', '7000.00');
        $this->get(route('his.exam.orders.print', ['exam' => $exam, 'type' => 'thuoc', 'order' => $order]))
            ->assertOk()->assertSee('Thuốc minh họa A');
    }

    public function test_orders_use_saved_clinical_context_and_catalog_prices_without_issuing_stock(): void
    {
        $doctor = User::factory()->create(['csytid' => 1, 'name' => 'Bác sĩ kiểm thử']);
        $this->actingAs($doctor);
        $feeGroup = DB::table('DMC_MANHOM')->insertGetId(['csytid' => 1, 'manhom' => 'KB', 'tennhom' => 'Khám bệnh']);
        $fee = ['csytid' => 1, 'tendichvu' => 'Công khám thử', 'nhom_id' => $feeGroup, 'donvitinh' => 'Lần', 'gia' => 80000];
        DB::table('DMC_DICHVU')->insert($fee + ['madichvu' => 'KBDUNG', 'trangthai' => false]);
        $defaultFeeId = DB::table('DMC_DICHVU')->insertGetId($fee + ['madichvu' => 'KB01', 'trangthai' => true]);
        $otherFeeId = DB::table('DMC_DICHVU')->insertGetId(array_replace($fee, ['gia' => 90000, 'madichvu' => 'KB02', 'trangthai' => true]));
        $this->getJson(route('his.exam.fees'))->assertOk()->assertJsonPath('0.id', $defaultFeeId);

        $patientInput = [
            'requestKey' => (string) Str::uuid(), 'name' => 'Bệnh nhân kiểm thử',
            'birthDate' => '1990-01-01', 'gender' => 'Nam',
        ];
        $first = $this->postJson(route('his.exam.start'), $patientInput)->assertOk()
            ->assertJsonPath('exam.examFee.id', $defaultFeeId)
            ->assertJsonPath('exam.examFee.gia', '80000.00');
        $examId = $first->json('exam.id');
        DB::table('DMC_DICHVU')->where('id', $defaultFeeId)->update(['gia' => 85000]);
        $this->postJson(route('his.exam.start'), $patientInput + ['congKhamId' => $defaultFeeId])
            ->assertOk()->assertJsonPath('exam.examFee.gia', '80000.00');
        $icdId = DB::table('DMC_ICD')->insertGetId(['maicd10' => 'TEST', 'tenicd10' => 'Mã kiểm thử']);
        $this->patchJson(route('his.exam.update', $examId), [
            'symptoms' => 'Nội dung kiểm thử', 'primary_icd_id' => $icdId, 'secondary_icd_ids' => [],
        ])->assertOk();

        $serviceGroup = DB::table('DMC_MANHOM')->insertGetId(['csytid' => 1, 'manhom' => 'DV', 'tennhom' => 'Xét nghiệm']);
        $serviceId = DB::table('DMC_DICHVU')->insertGetId([
            'csytid' => 1, 'madichvu' => 'DV01', 'tendichvu' => 'Dịch vụ thử', 'nhom_id' => $serviceGroup,
            'donvitinh' => 'Lần', 'gia' => '12500.50', 'trangthai' => true,
        ]);
        $servicePayload = [
            'requestKey' => (string) Str::uuid(),
            'rows' => [['dichvu_id' => $serviceId, 'soluong' => 2, 'ghichu' => 'Ghi chú riêng', 'phongthuchien' => 'Phòng mẫu']],
        ];
        $serviceUrl = route('his.exam.orders.store', ['exam' => $examId, 'type' => 'dich_vu']);
        $this->postJson($serviceUrl, [
            'requestKey' => (string) Str::uuid(), 'rows' => [['dichvu_id' => $defaultFeeId, 'soluong' => 1]],
        ])->assertUnprocessable()->assertJsonValidationErrors('rows.0.dichvu_id');
        $firstId = $this->postJson($serviceUrl, $servicePayload)->assertOk()->json('id');
        $this->postJson($serviceUrl, $servicePayload)->assertOk()->assertJsonPath('id', $firstId);
        $this->assertDatabaseHas('chitiet_chidinh_dichvu', ['phieu_id' => $firstId, 'thanhtien' => 25001]);
        $this->postJson(route('his.exam.orders.template', ['exam' => $examId, 'type' => 'dich_vu']), [
            'name' => 'Mẫu kiểm thử', 'rows' => $servicePayload['rows'],
        ])->assertOk();

        $drugGroup = DB::table('DMC_DUC_MANHOM')->insertGetId(['csytid' => 1, 'manhom' => 'TH', 'tennhom' => 'Thuốc mẫu']);
        $drug = Duoc::create([
            'csytid' => 1, 'mathuoc' => 'T01', 'tenthuoc' => 'Thuốc thử', 'nhom_id' => $drugGroup,
            'donvi' => 'Đơn vị mẫu', 'gia_ban' => '2000.25',
        ]);
        DB::table('DUC_TONKHO')->insert(['csytid' => 1, 'MA_THUOC' => 'T01', 'SOLUONG' => 25, 'SOLO' => 'L01', 'HANDUNG' => '2030-12-31']);
        $this->postJson(route('his.exam.orders.store', ['exam' => $examId, 'type' => 'thuoc']), [
            'requestKey' => (string) Str::uuid(),
            'loidan' => 'Lời dặn kiểm thử', 'thoigianhen' => '31/12/2026', 'songayhen' => 2,
            'rows' => [['thuoc_id' => $drug->id, 'duongdung' => 'Đường dùng kiểm thử', 'songay' => 2, 'soluong' => '1.5', 'cachdung' => 'Cách dùng kiểm thử']],
        ])->assertOk();
        $this->assertDatabaseCount('phieu_chidinh', 2);
        $this->assertDatabaseHas('DUC_TONKHO', ['MA_THUOC' => 'T01', 'SOLUONG' => 25]);

        $showUrl = route('his.exam.orders.show', $examId);
        $this->getJson($showUrl)->assertOk()
            ->assertJsonPath('doctor', $doctor->name)
            ->assertJsonPath('primary.code', 'TEST')
            ->assertJsonPath('fields.symptoms', 'Nội dung kiểm thử')
            ->assertJsonPath('orders.1.loidan', 'Lời dặn kiểm thử')
            ->assertJsonPath('orders.1.thoigianhen', '31/12/2026 00:00:00')
            ->assertJsonMissingPath('templates.0.rows.0.ghichu')
            ->assertJsonPath('total', '108001.38')
            ->assertJsonPath('costs.examFee', '80000.00')
            ->assertJsonPath('costs.services', '25001.00')
            ->assertJsonPath('costs.drugs', '3000.38');
        $this->postJson(route('his.exam.start'), $patientInput + ['congKhamId' => $otherFeeId])
            ->assertOk()->assertJsonPath('exam.examFee.id', $otherFeeId);
        $this->getJson($showUrl)->assertOk()->assertJsonPath('total', '118001.38');

        $updateService = route('his.exam.orders.update', ['exam' => $examId, 'type' => 'dich_vu', 'order' => $firstId]);
        $drugOrderId = $this->getJson($showUrl)->json('orders.1.id');
        $updateDrug = route('his.exam.orders.update', ['exam' => $examId, 'type' => 'thuoc', 'order' => $drugOrderId]);
        DB::table('DMC_DICHVU')->where('id', $serviceId)->update(['gia' => 15000]);
        $this->patchJson($updateService, [
            'rows' => [['dichvu_id' => $serviceId, 'soluong' => 3, 'ghichu' => 'Điều chỉnh']],
        ])->assertOk()->assertJsonPath('id', $firstId);
        $this->patchJson($updateDrug, [
            'loidan' => 'Lời dặn đã đổi', 'songayhen' => 4,
            'rows' => [['thuoc_id' => $drug->id, 'duongdung' => 'Đường dùng kiểm thử', 'songay' => 3, 'soluong' => '2', 'cachdung' => 'Cách dùng kiểm thử']],
        ])->assertOk()->assertJsonPath('id', $drugOrderId);
        $this->assertDatabaseCount('phieu_chidinh', 2);
        $this->getJson($showUrl)->assertOk()
            ->assertJsonPath('orders.0.rows.0.ghichu', 'Điều chỉnh')
            ->assertJsonPath('orders.1.loidan', 'Lời dặn đã đổi')
            ->assertJsonPath('costs.services', '37501.50')
            ->assertJsonPath('costs.drugs', '4000.50')
            ->assertJsonPath('total', '131502.00');
        $this->patchJson($updateService, ['rows' => [['dichvu_id' => $defaultFeeId, 'soluong' => 1]]])
            ->assertUnprocessable()->assertJsonValidationErrors('rows.0.dichvu_id');
        $this->assertDatabaseHas('chitiet_chidinh_dichvu', ['phieu_id' => $firstId, 'soluong' => 3]);
        $otherExam = $this->postJson(route('his.exam.start'), array_replace($patientInput, ['requestKey' => (string) Str::uuid()]))
            ->assertOk()->json('exam.id');
        $patientId = $first->json('patient.id');
        DB::table('khambenh')->where('id', $examId)->update(['thoidiemkham' => '2026-12-19 18:00:00']);
        DB::table('phieu_chidinh')->where('id', $drugOrderId)->update(['ngaytao' => '2026-12-19 18:30:00']);
        $newExam = $this->postJson(route('his.exam.new-visit', $patientId), ['requestKey' => (string) Str::uuid()])
            ->assertOk()->json('exam.id');
        DB::table('khambenh')->where('id', $newExam)->update(['thoidiemkham' => '2026-12-22 02:00:00']);
        $this->getJson(route('his.exam.orders.show', $newExam))->assertOk()
            ->assertJsonCount(1, 'remainingDrugs')
            ->assertJsonPath('remainingDrugs.0.code', 'T01')
            ->assertJsonPath('remainingDrugs.0.issuedDate', '20/12/2026')
            ->assertJsonPath('remainingDrugs.0.daysLeft', 1);
        $this->getJson($showUrl)->assertOk()->assertJsonCount(0, 'remainingDrugs');
        $this->getJson(route('his.exam.orders.show', $otherExam))->assertOk()->assertJsonCount(0, 'remainingDrugs');
        DB::table('khambenh')->where('id', $newExam)->update(['thoidiemkham' => '2026-12-22 17:00:00']);
        $this->getJson(route('his.exam.orders.show', $newExam))->assertOk()->assertJsonCount(0, 'remainingDrugs');
        $this->patchJson(route('his.exam.orders.update', ['exam' => $otherExam, 'type' => 'dich_vu', 'order' => $firstId]),
            ['rows' => $servicePayload['rows']])->assertNotFound();
        $servicePrint = route('his.exam.orders.print', ['exam' => $examId, 'type' => 'dich_vu', 'order' => $firstId]);
        $drugPrint = route('his.exam.orders.print', ['exam' => $examId, 'type' => 'thuoc', 'order' => $drugOrderId]);
        $this->get($servicePrint)->assertOk()->assertSee('PHIẾU CHỈ ĐỊNH DỊCH VỤ')
            ->assertSee('Bệnh nhân kiểm thử')->assertSee('Dịch vụ thử')->assertSee('Điều chỉnh');
        $this->get($drugPrint)->assertOk()->assertSee('ĐƠN THUỐC')->assertSee('Thuốc thử')
            ->assertSee('Lời dặn đã đổi')->assertDontSee('Lời dặn kiểm thử');
        $this->get(route('his.exam.orders.print', ['exam' => $examId, 'type' => 'thuoc', 'order' => $firstId]))->assertNotFound();
        $this->get(route('his.exam.orders.print', ['exam' => $otherExam, 'type' => 'dich_vu', 'order' => $firstId]))->assertNotFound();

        $this->actingAs(User::factory()->make(['csytid' => 1])->forceFill(['id' => $doctor->id + 100]));
        $this->patchJson($updateService, ['rows' => $servicePayload['rows']])->assertForbidden();

        $this->actingAs(User::factory()->create(['csytid' => 2]));
        $this->getJson($showUrl)->assertNotFound();
        $this->get($servicePrint)->assertNotFound();
        $this->postJson($serviceUrl, $servicePayload)->assertNotFound();
        $this->patchJson($updateDrug, [])->assertNotFound();
    }
}
