<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use App\Notifications\EmailVerificationCodeNotification;
use Illuminate\Auth\Events\Verified;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class EmailVerificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_unverified_users_are_directed_to_the_code_form(): void
    {
        $user = User::factory()->unverified()->create();

        $this->actingAs($user)->get(route('appearance.edit'))->assertRedirect(route('verification.notice'));
        $this->get(route('verification.notice'))->assertOk();
    }

    public function test_the_correct_code_verifies_the_email_and_opens_the_dashboard(): void
    {
        Notification::fake();
        Event::fake([Verified::class]);
        $user = User::factory()->unverified()->create(['csytid' => 1]);
        $code = $this->issueCode($user);

        $this->post(route('verification.verify'), ['code' => $code])
            ->assertRedirect(route('dashboard', absolute: false));

        $this->assertAuthenticatedAs($user);
        $this->assertTrue($user->fresh()->hasVerifiedEmail());
        $this->get(route('dashboard'))->assertOk();
        $this->post(route('verification.verify'), ['code' => $code])->assertRedirect();
        Event::assertDispatchedTimes(Verified::class, 1);
    }

    public function test_five_incorrect_codes_invalidate_the_challenge(): void
    {
        Notification::fake();
        $user = User::factory()->unverified()->create();
        $code = $this->issueCode($user);
        $wrongCode = $code === '123456' ? '654321' : '123456';

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->post(route('verification.verify'), ['code' => $wrongCode])->assertSessionHasErrors('code');
        }

        $this->post(route('verification.verify'), ['code' => $code])->assertSessionHasErrors('code');
        $this->assertFalse($user->fresh()->hasVerifiedEmail());
    }

    public function test_expired_codes_cannot_verify_an_email(): void
    {
        Notification::fake();
        $user = User::factory()->unverified()->create();
        $code = $this->issueCode($user);

        $this->travel(6)->minutes();
        $this->post(route('verification.verify'), ['code' => $code])->assertSessionHasErrors('code');
        $this->assertFalse($user->fresh()->hasVerifiedEmail());
    }

    public function test_a_code_for_one_account_cannot_verify_another_account(): void
    {
        Notification::fake();
        $code = $this->issueCode(User::factory()->unverified()->create());
        $other = User::factory()->unverified()->create();

        $this->actingAs($other)->post(route('verification.verify'), ['code' => $code])
            ->assertSessionHasErrors('code');
        $this->assertFalse($other->fresh()->hasVerifiedEmail());
    }

    public function test_verified_users_are_redirected_from_the_code_form(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->get(route('verification.notice'))
            ->assertRedirect(route('dashboard', absolute: false));
    }

    private function issueCode(User $user): string
    {
        $this->actingAs($user)->post(route('verification.send'))->assertRedirect();

        return Notification::sent($user, EmailVerificationCodeNotification::class)->last()->code;
    }
}
