<?php

namespace App\Policies;

use App\Models\User;
use stdClass;

class NationalPrescriptionPolicy
{
    public function useModule(User $user): bool
    {
        return $user->hasVerifiedEmail() && $user->can('access-his');
    }

    public function manageOrder(User $user, stdClass $order): bool
    {
        return $this->useModule($user) && (int) $order->nguoi_lap_id === (int) $user->id;
    }
}
