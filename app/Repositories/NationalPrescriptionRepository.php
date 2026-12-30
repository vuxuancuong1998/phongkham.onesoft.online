<?php

namespace App\Repositories;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class NationalPrescriptionRepository
{
    public function orders(int $facility): Builder
    {
        return DB::table('phieu_chidinh as p')
            ->join('khambenh as k', 'k.id', '=', 'p.khambenh_id')
            ->join('DMC_BENHNHAN as b', 'b.id', '=', 'k.benhnhan_id')
            ->where('p.loaiphieu', 'thuoc')->where('b.csytid', $facility);
    }

    public function log(int $facility, ?int $order, ?int $actor, string $action, ?int $httpStatus = null): void
    {
        DB::table('national_prescription_logs')->insert([
            'csytid' => $facility, 'order_id' => $order, 'actor_id' => $actor,
            'action' => $action, 'http_status' => $httpStatus, 'created_at' => now(),
        ]);
    }

    public function lines(int $facility, int $order): Builder
    {
        return DB::table('chitiet_chidinh_thuoc as l')
            ->leftJoin('DMC_DUC_DUOC as d', fn ($join) => $join->on('d.id', '=', 'l.thuoc_id')->where('d.csytid', $facility))
            ->where('l.phieu_id', $order)->orderBy('l.id');
    }
}
