<!doctype html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Phiếu hẹn khám lại {{ $code }}</title>
    <style>
        @page { size: A5 portrait; margin: 10mm; }
        body { margin: 0; color: #111; font: 14px/1.5 "Times New Roman", serif; }
        main { max-width: 128mm; margin: 1rem auto; padding: 0 1rem; }
        header { display: grid; grid-template-columns: 38% 1fr; gap: .55rem; text-align: center; line-height: 1.25; }
        h1 { text-align: center; font-size: 17px; margin: 1.8rem 0 .55rem; }
        p { margin: .3rem 0; overflow-wrap: anywhere; }
        .mark { border-bottom: 1px solid; display: block; width: 3rem; margin: .35rem auto 0; }
        .insurance { display: inline-block; vertical-align: middle; width: 11rem; height: 1.65rem; border: 1px solid #999;
            background: repeating-linear-gradient(to right, transparent 0 calc(10% - 1px), #aaa calc(10% - 1px) 10%); }
        .notes { white-space: pre-wrap; }
        .signature { text-align: center; width: max-content; max-width: 100%; margin: 1.5rem 0 0 auto; break-inside: avoid; }
        .doctor { margin-top: 2.6rem; }
        .tools { text-align: right; margin-bottom: .75rem; }
        @media print { .tools { display: none; } main { width: auto; max-width: none; margin: 0; padding: 0; } }
    </style>
</head>
<body>
<main>
    <div class="tools"><button type="button" onclick="window.print()">In / Lưu PDF</button></div>
    <header>
        <div>
            <strong>CƠ QUAN CHỦ QUẢN<br>(BYT/SYT/…)</strong>
            <div><strong>{{ $facility ?: 'Tên cơ sở KCB' }}</strong></div>
            <span class="mark"></span>
            <p>Số: {{ $code }}</p>
        </div>
        <div>
            <strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM<br>Độc lập - Tự do - Hạnh phúc</strong>
            <span class="mark"></span>
        </div>
    </header>

    <h1>PHIẾU HẸN KHÁM LẠI</h1>
    <p>Họ tên người bệnh: <strong>{{ $patient['name'] }}</strong> &nbsp; Giới: {{ $patient['gender'] ?: '………' }}</p>
    <p>Sinh ngày: {{ $birthDate ?: '…/…/……' }} &nbsp; Địa chỉ: {{ $patient['address'] ?: '………………………' }}</p>
    <p>Số thẻ BHYT: &nbsp; <span class="insurance" aria-label="Chưa có số thẻ BHYT"></span></p>
    <p>Hạn sử dụng: Từ …/…/…… &nbsp; Đến …/…/……</p>
    <p>Ngày khám bệnh: {{ $visitDate }}</p>
    <p>Ngày vào viện: …/…/…… &nbsp; Ngày ra viện: …/…/……</p>
    <p>Chẩn đoán: {{ $mainDiagnosis ?: '……………………………………' }}</p>
    <p>Bệnh kèm theo: {{ $otherDiagnoses ?: '……………………………………' }}</p>
    <p>Hẹn khám lại vào ngày <strong>{{ $appointment->day }} tháng {{ $appointment->month }} năm {{ $appointment->year }}</strong>,
        hoặc đến bất kỳ thời gian nào trước ngày được hẹn khám lại nếu có dấu hiệu (triệu chứng) bất thường.</p>
    @if ($notes)
        <p class="notes">Lời dặn: {{ $notes }}</p>
    @endif
    <p>Phiếu hẹn khám lại chỉ có giá trị sử dụng 01 (một) lần. Trường hợp không đúng hẹn cần liên hệ với cơ sở khám bệnh chữa bệnh để được giải quyết.</p>
    <footer class="signature">
        <p>………, ngày {{ $issueDate->day }} tháng {{ $issueDate->month }} năm {{ $issueDate->year }}</p>
        <strong>Bác sĩ, Y sĩ khám bệnh</strong>
        <p class="doctor">{{ $doctor }}</p>
    </footer>
</main>
</body>
</html>
