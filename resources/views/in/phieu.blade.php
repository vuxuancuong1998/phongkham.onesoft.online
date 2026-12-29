<!doctype html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>@yield('title') - {{ $code }}</title>
    <style>
        @page { size: A4 portrait; margin: 14mm; }
        body { font: 14px/1.45 Arial, sans-serif; color: #111; margin: 0; }
        h1 { font-size: 22px; text-align: center; margin: 16px 0 4px; }
        p { margin: 5px 0; }
        .center { text-align: center; }
        .sheet { max-width: 180mm; margin: 24px auto; padding: 16px; }
        .tools { text-align: right; margin-bottom: 12px; }
        .facility { border-bottom: 1px solid #444; padding-bottom: 8px; }
        .patient { margin: 18px 0 12px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #777; padding: 6px; vertical-align: top; overflow-wrap: anywhere; }
        th { text-align: left; }
        thead { display: table-header-group; }
        tr, .signature { break-inside: avoid; }
        .number { text-align: right; white-space: nowrap; }
        .signature { text-align: center; width: 45%; margin: 20px 0 0 auto; }
        .signature p:last-child { margin-top: 52px; }
        @media print {
            .tools { display: none; }
            .sheet { max-width: none; margin: 0; padding: 0; }
        }
    </style>
</head>
<body>
    <main class="sheet">
        <div class="tools"><button type="button" onclick="window.print()">In / Lưu PDF</button></div>

        {{-- Đổi tên, thêm logo hoặc địa chỉ phòng khám tại đây. --}}
        <header class="facility"><strong>PHÒNG KHÁM</strong></header>

        <h1>@yield('title')</h1>
        <p class="center">Số phiếu: {{ $code }} · Lập lúc: {{ $issuedAt }}</p>

        @hasSection('patient')
            @yield('patient')
        @else
        <section class="patient">
            <p><strong>Họ tên:</strong> {{ $patient['name'] }} · <strong>Mã BN:</strong> {{ $patient['code'] }}</p>
            <p><strong>Ngày sinh:</strong> {{ $birthDate ?: '—' }} · <strong>Giới tính:</strong> {{ $patient['gender'] ?: '—' }}</p>
            <p><strong>Địa chỉ:</strong> {{ $patient['address'] ?: '—' }}</p>
            @if ($recordCode)
                <p><strong>Mã bệnh án:</strong> {{ $recordCode }}</p>
            @endif
            @if ($diagnosis)
                <p><strong>Chẩn đoán chính:</strong> {{ $diagnosis->code }} — {{ $diagnosis->name }}</p>
            @endif
        </section>
        @endif

        @yield('details')

        @hasSection('signature')
            @yield('signature')
        @else
        <footer class="signature">
            <strong>Bác sĩ khám</strong>
            <p>(Ký, ghi rõ họ tên)</p>
            <p><strong>{{ $doctor }}</strong></p>
        </footer>
        @endif
    </main>
</body>
</html>
