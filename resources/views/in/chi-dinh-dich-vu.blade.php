@extends('in.phieu')

@section('title', 'PHIẾU CHỈ ĐỊNH DỊCH VỤ')

@section('details')
    <table>
        <thead>
            <tr>
                <th>STT</th><th>Mã dịch vụ</th><th>Tên dịch vụ</th><th>ĐVT</th>
                <th>SL</th><th>Đơn giá (đ)</th><th>Thành tiền (đ)</th><th>Ghi chú</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($rows as $row)
                <tr>
                    <td>{{ $loop->iteration }}</td>
                    <td>{{ $row->madichvu }}</td>
                    <td>{{ $row->tendichvu }}</td>
                    <td>{{ $row->donvitinh }}</td>
                    <td class="number">{{ $row->soluong }}</td>
                    <td class="number">{{ number_format($row->dongia, 2, ',', '.') }}</td>
                    <td class="number">{{ number_format($row->thanhtien, 2, ',', '.') }}</td>
                    <td>{{ $row->ghichu }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>
@endsection
