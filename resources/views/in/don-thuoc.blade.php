@extends('in.phieu')

@section('title', 'ĐƠN THUỐC')

@section('details')
    <table>
        <thead>
            <tr>
                <th>STT</th><th>Tên thuốc / vật tư</th><th>Số lượng</th><th>Đường dùng</th>
                <th>Số ngày</th><th>Liều dùng và cách dùng</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($rows as $row)
                <tr>
                    <td>{{ $loop->iteration }}</td>
                    <td>{{ $row->tenthuoc }}@if($row->mathuoc) ({{ $row->mathuoc }})@endif</td>
                    <td>{{ $row->soluong }} {{ $row->donvi }}</td>
                    <td>{{ $row->duongdung }}</td>
                    <td>{{ $row->songay }}</td>
                    <td>
                        @foreach (['Sáng' => $row->lieusang, 'Trưa' => $row->lieutrua, 'Chiều' => $row->lieuchieu, 'Tối' => $row->lieutoi] as $label => $dose)
                            @if ($dose !== null)
                                <div>{{ $label }}: {{ $dose }}</div>
                            @endif
                        @endforeach
                        @if ($row->lieudung)<div>{{ $row->lieudung }}</div>@endif
                        <div>{{ $row->cachdung }}</div>
                        @if ($row->ghichu)<div>Ghi chú: {{ $row->ghichu }}</div>@endif
                    </td>
                </tr>
            @endforeach
        </tbody>
    </table>
    @if ($receipt->loidan)
        <p><strong>Lời dặn:</strong> {{ $receipt->loidan }}</p>
    @endif
    @if ($followUp || $receipt->songayhen)
        <p><strong>Tái khám:</strong> {{ $followUp ?: 'Sau '.$receipt->songayhen.' ngày' }}</p>
    @endif
@endsection
