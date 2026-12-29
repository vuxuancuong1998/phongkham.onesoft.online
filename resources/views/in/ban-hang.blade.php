<!doctype html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Phiếu bán hàng {{ $code }}</title>
    <style>
        @page {
            @if ($sale->chedo_in === 'In trên giấy in nhiệt')
                size: 80mm 210mm;
                margin: 4mm;
            @else
                size: A5 portrait;
                margin: 8mm;
            @endif
        }
        body { margin: 1rem auto; max-width: {{ $sale->chedo_in === 'In trên giấy in nhiệt' ? '72mm' : '132mm' }}; font: 12px/1.45 Arial, sans-serif; }
        h1 { font-size: 16px; text-align: center; margin: .5rem 0; }
        button { margin-bottom: .5rem; }
        p { margin: .4rem 0; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border-bottom: 1px solid #aaa; padding: .2rem; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
        .number { text-align: right; }
        tr { break-inside: avoid; }
        @media print { button { display: none; } body { margin: 0; } }
    </style>
</head>
<body>
    <button type="button" onclick="window.print()">In / Lưu PDF</button>
    <h1>PHIẾU BÁN HÀNG {{ $code }}</h1>
    @if ($sale->ngayhuy)<p><strong>PHIẾU ĐÃ HỦY</strong></p>@endif
    <p>{{ $sale->cuahang }} · {{ $sale->quay }}</p>
    <p>Ngày bán: {{ $issuedAt }}</p>
    <p>Khách hàng: {{ $sale->khachhang ?: 'Khách lẻ' }}</p>
    <table>
        <thead><tr><th>Mặt hàng</th><th class="number">SL</th><th class="number">Thành tiền</th></tr></thead>
        <tbody>
            @foreach ($rows as $row)
                <tr>
                    <td>{{ $row->tenthuoc }}<br><small>Lô {{ $row->solo }} · {{ $row->donvi }}</small>
                        @if ($row->huongdan)<br><small>{{ $row->huongdan }}</small>@endif</td>
                    <td class="number">{{ $row->soluong }}</td>
                    <td class="number">{{ number_format($row->thanhtien, 2, ',', '.') }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>
    <p class="number">Giảm giá: {{ number_format($sale->giamgia, 2, ',', '.') }} đ</p>
    <p class="number"><strong>Tổng thanh toán: {{ number_format($sale->thanh_tien, 2, ',', '.') }} đ</strong></p>
    <p>Hình thức: {{ $sale->hinhthuc }}</p>
    @if ($sale->ghichu)<p>Ghi chú: {{ $sale->ghichu }}</p>@endif
</body>
</html>
