<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_administrators_can_access_management_and_lock_accounts(): void
    {
        $member = User::factory()->create();
        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($member)->get('/admin')->assertForbidden();
        $this->patchJson('/admin/accounts/'.$admin->id.'/lock', ['locked' => true])->assertForbidden();

        $this->actingAs($admin)->get('/admin')->assertOk();
        $this->patchJson('/admin/accounts/'.$admin->id.'/lock', ['locked' => true])->assertForbidden();
        $this->patch('/admin/accounts/'.$member->id.'/lock', ['locked' => true])->assertRedirect();
        $this->assertNotNull($member->fresh()->locked_at);
        $this->actingAs($member->fresh())->get('/settings/profile')->assertRedirect(route('login'));

        $this->post('/login', ['email' => $member->email, 'password' => 'password'])->assertSessionHasErrors('email');
        $this->assertGuest();
        $this->actingAs($admin)->patch('/admin/accounts/'.$member->id.'/lock', ['locked' => false])->assertRedirect();
        $this->assertNull($member->fresh()->locked_at);
    }

    public function test_admin_can_switch_clinics_and_filter_patients_while_clinic_requests_stay_scoped(): void
    {
        $first = DB::table('CSYT')->insertGetId(['tencsyt' => 'Phòng khám minh họa A']);
        $second = DB::table('CSYT')->insertGetId(['tencsyt' => 'Phòng khám minh họa B']);
        $admin = User::factory()->create(['is_admin' => true]);
        $this->actingAs($admin)->get('/dashboard')->assertRedirect(route('admin.index'));
        $this->get('/admin/clinics/'.$first)->assertOk()->assertInertia(fn (Assert $page) => $page->where('patientsCount', 0));

        $this->post('/admin/clinics/'.$first.'/enter')->assertRedirect(route('dashboard'));
        $this->get('/dashboard')->assertOk()->assertInertia(fn (Assert $page) => $page->where('adminClinic.id', $first));
        $this->postJson(route('his.exam.start'), ['name' => 'Bệnh nhân minh họa', 'birthDate' => '1990-01-01',
            'gender' => 'Nam', 'requestKey' => (string) Str::uuid()], ['X-CareOne-Clinic' => (string) $first])->assertOk();

        $this->get('/admin/patients?clinic='.$first)->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('records.total', 1)->where('records.data.0.tencsyt', 'Phòng khám minh họa A'));
        $this->get('/admin/patients?clinic='.$second)->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('records.total', 0));

        $this->post('/admin/clinics/'.$second.'/enter')->assertRedirect(route('dashboard'));
        $this->postJson(route('his.exam.start'), [], ['X-CareOne-Clinic' => (string) $first])->assertConflict();
        $this->assertNull($admin->fresh()->getRawOriginal('csytid'));
        $this->delete('/admin/clinic-context')->assertRedirect(route('admin.index', ['section' => 'clinics']));
        $this->getJson(route('his.exam.patient-list'))->assertForbidden();
    }

    public function test_admin_sets_a_new_password_and_invalidates_old_credentials(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $member = User::factory()->create();
        $token = Password::broker()->createToken($member);
        $url = '/admin/accounts/'.$member->id.'/reset-password';
        $newPassword = 'CareOne-Test-246!';
        $this->actingAs($admin)->get('/admin/accounts/'.$member->id)->assertOk();
        $this->post($url, ['password' => $newPassword, 'password_confirmation' => 'different'])->assertSessionHasErrors('password');
        $this->assertSame($member->password, $member->fresh()->password);

        $this->post($url, ['password' => $newPassword, 'password_confirmation' => $newPassword])->assertRedirect();
        $this->assertTrue(Hash::check($newPassword, $member->fresh()->password));
        $this->assertFalse(Password::broker()->tokenExists($member, $token));
        $this->post('/logout');
        $this->post('/login', ['email' => $member->email, 'password' => 'password'])->assertSessionHasErrors('email');
        $this->post('/login', ['email' => $member->email, 'password' => $newPassword])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($member);
    }
}
