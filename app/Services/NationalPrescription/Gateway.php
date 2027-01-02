<?php

namespace App\Services\NationalPrescription;

use App\Models\NationalPrescriptionConfig;
use App\Models\NationalPrescriptionDoctor;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class Gateway
{
    private const API = 'https://api.donthuocquocgia.vn';

    private const LOOKUP = 'https://www.donthuocquocgia.vn';

    private function request(string $host): PendingRequest
    {
        if (! config('national_prescription.enabled')) {
            throw new RuntimeException('Kết nối chưa được bật.');
        }

        return Http::baseUrl($host)->acceptJson()->asJson()->withoutRedirecting()->connectTimeout(4)->timeout(9);
    }

    public function authenticateFacility(NationalPrescriptionConfig $config): Response
    {
        return $this->request(self::API)->post('/api/auth/dang-nhap-co-so-kham-chua-benh', [
            'ma_lien_thong_co_so_kham_chua_benh' => $config->facility_code, 'password' => $config->password,
        ]);
    }

    public function authenticateDoctor(NationalPrescriptionConfig $config, NationalPrescriptionDoctor $doctor): Response
    {
        return $this->request(self::API)->post('/api/auth/dang-nhap-bac-si', [
            'ma_lien_thong_co_so_kham_chua_benh' => $config->facility_code,
            'ma_lien_thong_bac_si' => $doctor->doctor_code, 'password' => $doctor->password,
        ]);
    }

    public function linkDoctor(string $token, string $doctorCode, bool $link): Response
    {
        return $this->request(self::API)->withToken($token)->post($link ? '/api/v1/them-bac-si' : '/api/v1/xoa-bac-si',
            ['ma_lien_thong_bac_si' => $doctorCode]);
    }

    /** @param array<string, mixed> $payload */
    public function submit(string $token, array $payload): Response
    {
        return $this->request(self::API)->withToken($token)->post('/api/v1/gui-don-thuoc', $payload);
    }

    public function lookup(NationalPrescriptionConfig $config, string $code): Response
    {
        return $this->request(self::LOOKUP)->withHeaders(['app-name' => $config->lookup_app, 'app-key' => $config->lookup_key])
            ->get('/api/v1/thong-tin-don-thuoc/'.rawurlencode($code));
    }
}
