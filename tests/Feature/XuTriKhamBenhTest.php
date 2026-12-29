<?php

namespace Tests\Feature;

use App\Models\KhamBenh;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class XuTriKhamBenhTest extends TestCase
{
    use RefreshDatabase;

    public function test_disposition_prefills_prescription_notes_saves_and_prints_only_appointments(): void
    {
        $doctor = User::factory()->create(['csytid' => 1]);
        $this->actingAs($doctor);
        $exam = $this->postJson(route('his.exam.start'), [
            'requestKey' => (string) Str::uuid(), 'name' => 'Bệnh nhân kiểm thử',
            'birthDate' => '1995-01-01', 'gender' => 'Nữ', 'address' => 'Địa chỉ kiểm thử',
        ])->assertOk()->json('exam.id');
        $show = route('his.exam.disposition.show', $exam);
        $update = route('his.exam.disposition.update', $exam);
        $print = route('his.exam.disposition.print', $exam);
        $reopen = route('his.exam.disposition.reopen', $exam);
        $this->getJson($show)->assertOk()->assertJsonPath('suggestedNotes', null);
        $this->get($print)->assertNotFound();

        foreach ([
            ['loaiphieu' => 'thuoc', 'loidan' => 'Lời dặn đầu tiên'],
            ['loaiphieu' => 'thuoc', 'loidan' => 'Lời dặn mới nhất'],
            ['loaiphieu' => 'thuoc', 'loidan' => 'Lời dặn đã hủy', 'deleted_at' => now()],
        ] as $order) {
            DB::table('phieu_chidinh')->insert($order + [
                'khambenh_id' => $exam, 'nguoi_lap_id' => $doctor->id,
                'khoa_yeucau' => (string) Str::uuid(), 'ngaytao' => now(),
            ]);
        }

        $date = KhamBenh::findOrFail($exam)->thoidiemkham->copy()->timezone('Asia/Ho_Chi_Minh')->addDays(7)->toDateString();
        $this->getJson($show)->assertJsonPath('suggestedNotes', 'Lời dặn mới nhất');
        $this->patchJson($update, ['type' => 'hen_kham'])->assertUnprocessable()->assertJsonValidationErrors('date');
        $this->patchJson($update, ['type' => 'hen_kham', 'date' => '1901-01-01'])->assertUnprocessable();
        $this->patchJson($update, ['type' => 'hen_kham', 'date' => $date, 'notes' => 'Lời dặn đã điều chỉnh'])
            ->assertOk()->assertJsonPath('exam.closed', true)->assertJsonPath('exam.statusName', 'Kết thúc khám');
        $this->patchJson(route('his.exam.update', $exam), ['secondary_icd_ids' => []])->assertUnprocessable();
        $this->patchJson($update, ['type' => 'khac'])->assertUnprocessable();
        $this->getJson($show)->assertJsonPath('type', 'hen_kham')->assertJsonPath('date', $date)
            ->assertJsonPath('notes', 'Lời dặn đã điều chỉnh');
        $patientId = KhamBenh::findOrFail($exam)->benhnhan_id;
        $historyDetail = route('his.exam.patient-history-detail', [$patientId, $exam]);
        $this->getJson(route('his.exam.patient-history', $patientId))->assertOk()
            ->assertJsonPath('data.0.id', $exam)
            ->assertJsonPath('data.0.disposition', 'Hẹn khám')
            ->assertJsonPath('data.0.statusName', 'Kết thúc khám');
        $this->get($historyDetail)->assertOk()->assertHeader('Cache-Control', 'no-store, private')
            ->assertInertia(fn (AssertableInertia $page) => $page->component('his/exam-history-detail')
                ->where('visit.id', $exam)->where('visit.disposition', 'Hẹn khám')->where('patient.id', $patientId));
        $otherPatient = $this->postJson(route('his.exam.start'), [
            'requestKey' => (string) Str::uuid(), 'name' => 'Bệnh nhân khác',
            'birthDate' => '1996-01-01', 'gender' => 'Nam',
        ])->assertOk()->json('patient.id');
        $this->get(route('his.exam.patient-history-detail', [$otherPatient, $exam]))->assertNotFound();

        $this->get($print)->assertOk()->assertSee('PHIẾU HẸN KHÁM LẠI')->assertSee('Bệnh nhân kiểm thử')
            ->assertSee('Lời dặn đã điều chỉnh')->assertDontSee('Lời dặn đã hủy');

        $this->actingAs(User::factory()->create(['csytid' => 2]));
        $this->get($historyDetail)->assertNotFound();
        $this->get($print)->assertNotFound();
        $this->patchJson($update, ['type' => 'khac'])->assertNotFound();

        $this->actingAs($doctor);
        $this->patchJson($reopen)->assertOk()->assertJsonPath('exam.closed', false)->assertJsonPath('exam.statusName', 'Đang khám');
        $this->patchJson(route('his.exam.update', $exam), ['secondary_icd_ids' => [], 'symptoms' => 'Cập nhật sau mở'])
            ->assertOk();
        $this->patchJson($update, ['type' => 'cap_toa'])->assertOk()->assertJsonPath('exam.closed', true);
        $this->getJson($show)->assertJsonPath('type', 'cap_toa')->assertJsonPath('date', null);
        $this->get($print)->assertNotFound();
        $this->patchJson($reopen)->assertOk();
        $this->patchJson($update, ['type' => 'khac'])->assertOk()->assertJsonPath('exam.closed', true);
    }
}
