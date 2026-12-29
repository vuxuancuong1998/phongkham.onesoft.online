<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class KhamBenhTest extends TestCase
{
    use RefreshDatabase;

    public function test_saving_a_patient_starts_one_visit_and_clinical_details_can_be_saved(): void
    {
        $this->freezeTime();
        $this->actingAs(User::factory()->create(['csytid' => 1]));
        $payload = [
            'requestKey' => (string) Str::uuid(),
            'name' => 'Benh nhan thu nghiem',
            'birthDate' => '1990-10-02',
            'gender' => 'Nữ',
            'address' => 'Dia chi thu nghiem',
        ];

        $first = $this->postJson(route('his.exam.start'), $payload)->assertOk()
            ->assertJsonPath('exam.startedAt', now()->startOfSecond()->toISOString())
            ->assertJsonPath('exam.statusName', 'Chờ khám');
        $patientId = $first->json('patient.id');
        $examId = $first->json('exam.id');
        $this->postJson(route('his.exam.start'), $payload)->assertOk()->assertJsonPath('exam.id', $examId);
        $this->assertDatabaseCount('DMC_BENHNHAN', 1);
        $this->assertDatabaseCount('khambenh', 1);
        $this->assertDatabaseHas('DMC_BENHNHAN', ['id' => $patientId, 'namsinh' => 1990, 'gioitinhid' => 2, 'csytid' => 1]);
        $this->getJson(route('his.exam.patient-list'))->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $patientId)
            ->assertJsonPath('data.0.examStatus', 'Chờ khám');
        $this->getJson(route('his.exam.patient-list', ['ngay_kham' => now('Asia/Ho_Chi_Minh')->subDay()->toDateString()]))
            ->assertOk()->assertJsonPath('total', 0);

        $primary = DB::table('DMC_ICD')->insertGetId(['maicd10' => 'TEST-01', 'tenicd10' => 'Chan doan kiem thu']);
        $secondary = DB::table('DMC_ICD')->insertGetId(['maicd10' => 'TEST-02', 'tenicd10' => 'Chan doan kem kiem thu']);
        $this->getJson(route('his.exam.icd', ['q' => 'TEST-01']))->assertOk()
            ->assertJsonPath('0.code', 'TEST-01')
            ->assertJsonPath('0.name', 'Chan doan kiem thu');
        $this->patchJson(route('his.exam.update', $examId), [
            'primary_icd_id' => $primary,
            'secondary_icd_ids' => [$primary],
        ])->assertUnprocessable()->assertJsonValidationErrors('secondary_icd_ids');

        $this->patchJson(route('his.exam.update', $examId), [
            'symptoms' => 'Noi dung kiem thu',
            'weight' => '48.5',
            'primary_icd_id' => $primary,
            'secondary_icd_ids' => [$secondary],
        ])->assertOk()->assertJsonPath('statusName', 'Đang khám');
        $this->assertDatabaseHas('khambenh', [
            'id' => $examId, 'benhnhan_id' => $patientId, 'icd_chinh_id' => $primary, 'cannang' => 48.5,
            'trangthai_id' => 2,
        ]);
        $this->getJson(route('his.exam.patient-history', $patientId))->assertOk()
            ->assertJsonPath('data.0.id', $examId)
            ->assertJsonPath('data.0.statusName', 'Đang khám');
        $this->getJson(route('his.exam.patient-record', $patientId))->assertOk()
            ->assertJsonPath('exam.id', $examId)
            ->assertJsonPath('requestKey', $payload['requestKey'])
            ->assertJsonPath('fields.symptoms', 'Noi dung kiem thu')
            ->assertJsonPath('primary.code', 'TEST-01')
            ->assertJsonPath('secondary.0.code', 'TEST-02');
        $this->getJson(route('his.exam.patient-list', ['trangthai_id' => 2]))
            ->assertOk()->assertJsonPath('data.0.examStatus', 'Đang khám');
        $this->getJson(route('his.exam.patient-list', ['trangthai_id' => 1]))
            ->assertOk()->assertJsonPath('total', 0);
        $this->postJson(route('his.exam.start'), [
            ...$payload,
            'id' => $patientId,
            'requestKey' => (string) Str::uuid(),
        ])->assertOk();
        $this->getJson(route('his.exam.patient-record', ['patient' => $patientId, 'luot_kham_id' => $examId]))
            ->assertOk()->assertJsonPath('exam.id', $examId)->assertJsonPath('fields.symptoms', 'Noi dung kiem thu');
        $this->getJson(route('his.exam.patient-record', $patientId))
            ->assertOk()->assertJsonPath('fields.symptoms', null);
        $this->postJson(route('his.exam.patients'), ['weight' => '48.5'])->assertOk()
            ->assertJsonPath('0.id', $patientId);

        $this->actingAs(User::factory()->create(['csytid' => 2]));
        $this->getJson(route('his.exam.patient-record', $patientId))->assertNotFound();
        $this->getJson(route('his.exam.patient-history', $patientId))->assertNotFound();
        $this->getJson(route('his.exam.patient-list'))->assertOk()->assertJsonPath('total', 0);
        $this->postJson(route('his.exam.patients'), ['weight' => '48.5'])->assertOk()->assertExactJson([]);
        $this->patchJson(route('his.exam.update', $examId), ['secondary_icd_ids' => []])->assertForbidden();
    }

    public function test_date_filter_uses_vietnam_midnight(): void
    {
        $this->travelTo(now('UTC')->setDate(2026, 12, 25)->setTime(17, 0));
        $this->actingAs(User::factory()->create(['csytid' => 1]));
        $this->postJson(route('his.exam.start'), [
            'requestKey' => (string) Str::uuid(),
            'name' => 'Benh nhan kiem thu mui gio',
            'birthDate' => '1990-10-02',
            'gender' => 'Nữ',
        ])->assertOk();

        $this->getJson(route('his.exam.patient-list', ['ngay_kham' => '2026-12-25']))
            ->assertOk()->assertJsonPath('total', 0);
        $this->getJson(route('his.exam.patient-list', ['ngay_kham' => '2026-12-26']))
            ->assertOk()->assertJsonPath('total', 1);
        $this->getJson(route('his.exam.patient-list', ['tu_ngay' => '2026-12-24', 'den_ngay' => '2026-12-25']))
            ->assertOk()->assertJsonPath('total', 0);
        $this->getJson(route('his.exam.patient-list', ['tu_ngay' => '2026-12-25', 'den_ngay' => '2026-12-26']))
            ->assertOk()->assertJsonPath('total', 1);
        $this->getJson(route('his.exam.patient-list', ['tu_ngay' => '2026-12-26', 'den_ngay' => '2026-12-25']))
            ->assertUnprocessable()->assertJsonValidationErrors('den_ngay');
        $this->getJson(route('his.exam.patient-list', ['tu_ngay' => '2026-12-26']))
            ->assertUnprocessable()->assertJsonValidationErrors('den_ngay');
    }

    public function test_creating_a_new_visit_assigns_a_new_medical_record_code_to_the_same_patient(): void
    {
        $this->actingAs(User::factory()->create(['csytid' => 1]));
        $first = $this->postJson(route('his.exam.start'), [
            'requestKey' => (string) Str::uuid(),
            'name' => 'Benh nhan kiem thu',
            'birthDate' => '1990-10-02',
            'gender' => 'Nữ',
        ])->assertOk();
        $patientId = $first->json('patient.id');
        $firstCode = $first->json('exam.medicalRecordCode');
        $payload = ['requestKey' => (string) Str::uuid()];
        $url = route('his.exam.new-visit', $patientId);

        $second = $this->postJson($url, $payload)->assertOk()
            ->assertJsonPath('patient.id', $patientId)
            ->assertJsonPath('patient.code', $first->json('patient.code'));
        $secondCode = $second->json('exam.medicalRecordCode');
        $this->assertMatchesRegularExpression('/^BA\d+$/', $firstCode);
        $this->assertMatchesRegularExpression('/^BA\d+$/', $secondCode);
        $this->assertNotSame($firstCode, $secondCode);
        $this->assertDatabaseHas('dotdieutri', ['khambenh_id' => $second->json('exam.id'), 'maba' => $secondCode]);

        $this->postJson($url, $payload)->assertOk()
            ->assertJsonPath('exam.id', $second->json('exam.id'))
            ->assertJsonPath('exam.medicalRecordCode', $secondCode);
        $this->assertDatabaseCount('DMC_BENHNHAN', 1);
        $this->assertDatabaseCount('khambenh', 2);
        $this->assertDatabaseCount('dotdieutri', 2);
        $this->getJson(route('his.exam.patient-history', $patientId))->assertOk()
            ->assertJsonPath('data.0.medicalRecordCode', $secondCode)
            ->assertJsonPath('data.1.medicalRecordCode', $firstCode);

        $this->actingAs(User::factory()->create(['csytid' => 2]));
        $this->postJson($url, ['requestKey' => (string) Str::uuid()])->assertNotFound();
    }
}
