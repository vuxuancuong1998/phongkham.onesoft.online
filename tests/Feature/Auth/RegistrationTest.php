<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use App\Notifications\EmailVerificationCodeNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Laravel\Fortify\Features;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->skipUnlessFortifyHas(Features::registration());
    }

    public function test_registration_screen_can_be_rendered(): void
    {
        $this->get(route('register'))->assertOk();
    }

    public function test_new_users_receive_an_isolated_facility_and_must_verify_email(): void
    {
        Notification::fake();
        $otherFacility = DB::table('CSYT')->insertGetId(['tencsyt' => 'Cơ sở khác']);
        $otherUser = User::factory()->create(['csytid' => $otherFacility]);
        $patientData = ['name' => 'Người bệnh kiểm thử', 'birthDate' => '1990-01-01', 'gender' => 'Nam'];
        $otherVisit = $this->actingAs($otherUser)->postJson(route('his.exam.start'), $patientData + [
            'requestKey' => (string) Str::uuid(),
        ])->assertOk()->json('exam.id');
        auth()->logout();
        $this->post(route('register.store'), [
            'name' => 'Người dùng kiểm thử',
            'so_dien_thoai' => '0912 345 678',
            'ten_phong_kham' => 'Phòng khám An Tâm',
            'dia_chi_phong_kham' => 'Số nhà 454 - Phường Kon Tum - Tỉnh Quảng Ngãi',
            'email' => 'Test@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'terms' => true,
            'csytid' => $otherFacility,
        ])->assertRedirect(route('dashboard', absolute: false));

        $user = User::where('email', 'test@example.com')->firstOrFail();
        $this->assertAuthenticatedAs($user);
        $this->assertSame('0912345678', $user->so_dien_thoai);
        $this->assertSame('Phòng khám An Tâm', $user->ten_phong_kham);
        $this->assertSame('Số nhà 454 - Phường Kon Tum - Tỉnh Quảng Ngãi', $user->dia_chi_phong_kham);
        $this->assertNotEquals($otherFacility, $user->csytid);
        $this->assertDatabaseHas('CSYT', [
            'id' => $user->csytid,
            'tencsyt' => $user->ten_phong_kham,
            'diachi' => $user->dia_chi_phong_kham,
            'sodienthoai' => $user->so_dien_thoai,
            'email' => $user->email,
        ]);
        $this->assertNotNull($user->terms_accepted_at);
        $this->assertFalse($user->hasVerifiedEmail());
        $this->get(route('dashboard'))->assertRedirect(route('verification.notice'));

        Notification::assertSentTo($user, EmailVerificationCodeNotification::class);
        $notification = Notification::sent($user, EmailVerificationCodeNotification::class)->first();
        $this->post(route('verification.verify'), ['code' => $notification->code])->assertRedirect();
        $this->assertTrue($user->fresh()->hasVerifiedEmail());
        $this->get(route('dashboard'))->assertOk();
        $this->getJson(route('his.billing.show', $otherVisit))->assertNotFound();
        $this->getJson(route('his.billing.index'))->assertJsonPath('visits', []);
        $patientId = $this->postJson(route('his.exam.start'), $patientData + [
            'requestKey' => (string) Str::uuid(),
        ])->assertOk()->json('patient.id');
        $this->assertDatabaseHas('DMC_BENHNHAN', ['id' => $patientId, 'csytid' => $user->csytid]);
    }

    public function test_registration_requires_terms_and_valid_fields(): void
    {
        $this->from(route('register'))->post(route('register.store'), [
            'email' => 'invalid', 'password' => 'short', 'password_confirmation' => 'different',
            'so_dien_thoai' => '123abc',
        ])->assertRedirect(route('register'))->assertSessionHasErrors([
            'name', 'email', 'password', 'terms', 'so_dien_thoai', 'ten_phong_kham', 'dia_chi_phong_kham',
        ]);
        $this->assertGuest();
    }

    public function test_public_pages_are_available_to_guests(): void
    {
        $this->get(route('home'))->assertOk();
        $this->get(route('clinic.terms'))->assertOk();
        $this->assertGuest();
    }
}
