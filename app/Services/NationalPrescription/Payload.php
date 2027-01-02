<?php

namespace App\Services\NationalPrescription;

use App\Models\KhamBenh;
use App\Models\NationalPrescriptionConfig;
use App\Repositories\NationalPrescriptionRepository;
use Carbon\CarbonImmutable;
use Illuminate\Validation\ValidationException;
use stdClass;

class Payload
{
    public function __construct(private NationalPrescriptionRepository $orders) {}

    /** @return array<string, mixed> */
    public function build(NationalPrescriptionConfig $config, stdClass $order, string $code, ?string $signature, bool $preview = false): array
    {
        $exam = KhamBenh::findOrFail((int) $order->khambenh_id);
        $patient = $exam->patient;
        $clinical = $exam->clinicalData();
        if (! $patient->tenbenhnhan || ! $patient->ngaysinh || ! trim((string) $patient->diachi) || ! $clinical['primary']) {
            $this->invalid('Đơn cần có họ tên, ngày sinh, địa chỉ và chẩn đoán ICD chính.');
        }
        if (! $config->treatment_code) {
            $this->invalid('Chưa cấu hình mã hình thức điều trị theo danh mục chính thức.');
        }
        if (! $preview && config('national_prescription.require_signature') && ! $signature) {
            $this->invalid('Cần chữ ký số của bác sĩ đúng chuẩn đã được đơn vị vận hành xác nhận.');
        }
        $birth = CarbonImmutable::parse($patient->ngaysinh, 'Asia/Ho_Chi_Minh');
        $issued = CarbonImmutable::parse($order->ngaytao, config('app.timezone'))->setTimezone('Asia/Ho_Chi_Minh');
        if ($birth->isAfter($issued)) {
            $this->invalid('Ngày sinh bệnh nhân không hợp lệ.');
        }
        $guardian = null;
        if ($birth->addMonthsNoOverflow(72)->isAfter($issued)) {
            $parts = [$patient->tennguoithan, $patient->dienthoainguoithan, $patient->diachinguoithan];
            if (collect($parts)->contains(fn ($part) => blank($part))) {
                $this->invalid('Đơn của trẻ dưới 72 tháng cần họ tên, điện thoại và địa chỉ người giám hộ.');
            }
            $guardian = implode(' · ', $parts);
        }

        $lines = $this->orders->lines($config->csytid, $order->id)->get(['l.*', 'd.ma_thuoc_quoc_gia', 'd.hoatchat']);
        if ($lines->isEmpty()) {
            $this->invalid('Đơn chưa có dòng thuốc.');
        }
        $items = $lines->map(function ($line) {
            if ($line->thuoc_id === null) {
                $this->invalid('Đơn có thuốc kê thủ công chưa có mã thuốc quốc gia.');
            }
            if (blank($line->ma_thuoc_quoc_gia) || blank($line->hoatchat) || blank($line->cachdung)
                || blank($line->tenthuoc) || blank($line->donvi) || (float) $line->soluong <= 0) {
                $this->invalid('Mỗi thuốc cần mã quốc gia, hoạt chất, tên, đơn vị, số lượng và cách dùng hợp lệ.');
            }
            $instructions = implode(' · ', array_filter([$line->duongdung, $line->lieudung, $line->cachdung]));
            if (mb_strlen($instructions) > 500) {
                $this->invalid('Cách dùng thuốc vượt độ dài được API công bố.');
            }

            return [
                'ma_thuoc' => $line->ma_thuoc_quoc_gia, 'biet_duoc' => $line->hoatchat, 'ten_thuoc' => $line->tenthuoc,
                'don_vi_tinh' => $line->donvi, 'so_luong' => (float) $line->soluong, 'cach_dung' => $instructions,
            ];
        })->all();
        if (mb_strlen((string) $order->loidan) > 2000 || mb_strlen((string) $guardian) > 500) {
            $this->invalid('Lời dặn hoặc thông tin giám hộ vượt độ dài được API công bố.');
        }
        $diagnoses = collect([$clinical['primary'], ...$clinical['secondary']])->map(fn ($entry) => [
            'ma_chan_doan' => data_get($entry, 'code'), 'ten_chan_doan' => data_get($entry, 'name'),
        ])->filter(fn ($entry) => filled($entry['ma_chan_doan']) && filled($entry['ten_chan_doan']))->values()->all();
        $phone = $patient->sdtbenhnhan;

        return array_filter([
            'loai_don_thuoc' => 'c', 'ma_don_thuoc' => $code, 'ho_ten_benh_nhan' => $patient->tenbenhnhan,
            'ngay_sinh_benh_nhan' => $birth->format('d/m/Y'), 'dia_chi' => $patient->diachi,
            'can_nang' => $exam->cannang === null ? null : (float) $exam->cannang,
            'gioi_tinh' => match ((int) $patient->gioitinhid) {
                1 => 2, 2 => 3, default => 1
            },
            'thong_tin_nguoi_giam_ho' => $guardian, 'chan_doan' => $diagnoses,
            'hinh_thuc_dieu_tri' => $config->treatment_code, 'thong_tin_don_thuoc' => $items, 'loi_dan' => $order->loidan,
            'so_dien_thoai_nguoi_kham_benh' => preg_match('/^\d{1,12}$/D', (string) $phone) ? $phone : null,
            'ngay_tai_kham' => $order->songayhen, 'ngay_gio_ke_don' => $issued->format('Y-m-d H:i:s'), 'signature' => $signature,
        ], fn ($value) => $value !== null);
    }

    private function invalid(string $message): never
    {
        throw ValidationException::withMessages(['order' => $message]);
    }
}
