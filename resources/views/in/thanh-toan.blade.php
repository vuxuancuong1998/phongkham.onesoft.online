@extends('in.phieu', ['issuedAt' => $date])

@section('title', match ($receipt->loai) {
    'TAM_UNG' => 'PHIẾU THU TẠM ỨNG',
    'HOAN_UNG' => 'PHIẾU HOÀN ỨNG',
    default => 'PHIẾU THU VIỆN PHÍ',
})

@section('patient')
    <section class="patient">
        @if ($receipt->ngay_huy)
            <p><strong>PHIẾU ĐÃ HỦY</strong></p>
        @endif
        <p><strong>Họ tên:</strong> {{ $receipt->hoten_benhnhan }}</p>
        <p><strong>Lượt khám:</strong> {{ $receipt->khambenh_id }} · <strong>Quầy:</strong> {{ $receipt->quay }}</p>
    </section>
@endsection

@section('details')
    <table>
        <tbody>
            <tr><th>Tổng chi phí</th><td class="number">{{ number_format($receipt->tong_chiphi, 2, ',', '.') }} đ</td></tr>
            <tr><th>Miễn giảm trên phiếu</th><td class="number">{{ number_format($receipt->miengiam, 2, ',', '.') }} đ</td></tr>
            <tr><th>{{ $receipt->loai === 'HOAN_UNG' ? 'Số tiền hoàn' : 'Số tiền thu' }}</th>
                <td class="number"><strong>{{ number_format($receipt->sotien, 2, ',', '.') }} đ</strong></td></tr>
        </tbody>
    </table>
    <p><strong>Hình thức:</strong> {{ match ($receipt->hinhthuc) {
        'CHUYENKHOAN' => 'Chuyển khoản',
        'THE' => 'Thẻ ngân hàng',
        default => 'Tiền mặt',
    } }}</p>
    @if ($receipt->lydo)<p><strong>Lý do:</strong> {{ $receipt->lydo }}</p>@endif
    @if ($receipt->ghichu)<p><strong>Ghi chú:</strong> {{ $receipt->ghichu }}</p>@endif
@endsection

@section('signature')
    <footer class="signature">
        <strong>Người lập phiếu</strong>
        <p>(Ký, ghi rõ họ tên)</p>
        <p><strong>{{ $creator }}</strong></p>
    </footer>
@endsection
