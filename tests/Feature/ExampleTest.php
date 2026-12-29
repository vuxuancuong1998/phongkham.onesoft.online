<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_login_before_opening_his(): void
    {
        foreach (['home', 'dashboard', 'his.kham-benh', 'his.nhap-kho'] as $route) {
            $this->get(route($route))->assertRedirect(route('login'));
        }
    }

    public function test_verified_users_can_open_an_his_module(): void
    {
        $this->withoutVite();

        $this->actingAs(User::factory()->create())
            ->get(route('his.kham-benh'))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('his/workspace')
                ->where('section', 'kham-benh'));
    }
}
