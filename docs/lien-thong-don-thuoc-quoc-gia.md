# Liên thông Đơn thuốc Quốc gia

## Căn cứ kỹ thuật

- [Hướng dẫn kết nối do Cổng Đơn thuốc Quốc gia công bố](https://donthuocquocgia.vn/quyet-dinh-808.pdf)
- [Cổng Đơn thuốc Quốc gia](https://donthuocquocgia.vn/)

Bản công khai mô tả xác thực cơ sở, xác thực bác sĩ, thêm/gỡ bác sĩ, gửi đơn và truy vấn theo mã đơn. HIS triển khai các hợp đồng này theo tài liệu 808. Chưa có thông tin kiểm thử được cấp quyền để xác nhận phiên bản vận hành, định dạng chữ ký và phản hồi thực tế.

| Nghiệp vụ               | Đường dẫn trong tài liệu                         |
| ----------------------- | ------------------------------------------------ |
| Đăng nhập cơ sở         | POST `/api/auth/dang-nhap-co-so-kham-chua-benh`  |
| Đăng nhập bác sĩ        | POST `/api/auth/dang-nhap-bac-si`                |
| Thêm/gỡ liên kết bác sĩ | POST `/api/v1/them-bac-si`, `/api/v1/xoa-bac-si` |
| Gửi đơn                 | POST `/api/v1/gui-don-thuoc`                     |
| Đối soát theo mã        | GET `/api/v1/thong-tin-don-thuoc/{ma_don_thuoc}` |

Tra cứu theo mã dùng quyền `app-name` và `app-key` do đơn vị vận hành cấp. Xác nhận quyền sử dụng API tra cứu cho quy trình đối soát HIS trước khi triển khai.

## Cài đặt

1. Chạy migration `2026_12_26_110000_create_national_prescription_tables.php`. Module tái sử dụng phiếu, thuốc, lượt khám và bệnh nhân hiện có. Migration tạo bảng cấu hình, bác sĩ, trạng thái gửi và nhật ký. Nhật ký lưu cả thao tác nghiệp vụ lẫn mã HTTP.
2. Giữ `NATIONAL_PRESCRIPTION_ENABLED=false` trong khi cấu hình và kiểm thử.
3. Mở **Liên thông đơn thuốc quốc gia → Cấu hình kết nối**. Nhập mã liên thông, mã cơ sở KCB 5 ký tự dùng làm tiền tố, mã hình thức điều trị xác nhận với đơn vị vận hành và thông tin tra cứu. Ánh xạ mã thuốc quốc gia cho từng thuốc sử dụng. Ô bí mật để trống sẽ giữ giá trị đã lưu.
4. Trong **Bác sĩ liên thông**, cấu hình mã và mật khẩu bác sĩ của tài khoản HIS đang đăng nhập. Khi môi trường đã được cấp phép và bật kết nối, dùng các nút xác thực cơ sở, liên kết, rồi xác thực bác sĩ.
5. Thiết lập scheduler và worker riêng. Trên máy Windows phát triển có thể dùng hai cửa sổ PowerShell từ thư mục dự án:

```powershell
& C:\xampp\php\php.exe artisan schedule:work
& C:\xampp\php\php.exe artisan queue:work database --queue=national-prescriptions --timeout=65
```

6. Chỉ bật `NATIONAL_PRESCRIPTION_ENABLED=true` sau khi được phép kết nối và đã xác nhận hợp đồng, quyền tra cứu, chữ ký, ánh xạ dữ liệu bằng bộ dữ liệu giả được cấp phép. Gateway trỏ vào các tên miền chính thức theo tài liệu; bản này chưa có địa chỉ sandbox được cấp. Tải lại cấu hình và khởi động lại worker sau khi đổi `.env`.

## Luồng thao tác

- Lưu đơn trong màn Khám bệnh như hiện tại. Mở **Liên thông đơn thuốc quốc gia → Đơn thuốc**, kiểm tra chi tiết và xác nhận hoàn tất đơn **thông thường**. Các loại đơn đặc biệt nằm ngoài phạm vi adapter này.
- Khi bên vận hành yêu cầu chữ ký, dùng **Tải dữ liệu để ký** và nhập chữ ký từ giải pháp ký đã được xác nhận. HIS chưa tích hợp nhà cung cấp ký và không tự xác minh định dạng chữ ký độc lập. `NATIONAL_PRESCRIPTION_REQUIRE_SIGNATURE=true` là mặc định. Không tắt yêu cầu chữ ký nếu chưa có xác nhận chính thức. Tệp xuất có dữ liệu bệnh nhân và chỉ được dùng trong quy trình ký được phép.
- Nếu cơ sở bật gửi tự động, đơn hợp lệ được đưa vào hàng đợi khi hoàn tất. Nếu tắt, dùng **Gửi** hoặc **Gửi đã chọn**. Luồng khám không chờ lời gọi ra cổng.
- Worker tra cứu mã trước khi gửi. Nếu timeout hoặc kết quả không xác định, worker chỉ đối soát bằng mã cũ. Phản hồi không tìm thấy sau timeout vẫn giữ trạng thái chưa xác định để người vận hành kiểm tra. Với lỗi từ chối rõ ràng, người dùng có thể yêu cầu gửi lại và worker vẫn tra cứu trước.
- Có thể sửa hoặc hủy tại HIS đối với đơn chưa gửi. Đơn đã hoàn tất nhưng chưa được worker xử lý sẽ mất bản dữ liệu chuẩn bị khi sửa và cần hoàn tất lại. Hủy đơn tại HIS sử dụng dấu xóa mềm và dừng bản ghi đang chờ. Phiếu đã quyết toán được bảo vệ.
- Đơn đã liên thông chỉ ghi nhận yêu cầu **hủy/thay thế** và lý do. Trạng thái chờ không làm mất hiệu lực của đơn. Không có kết nối hủy/thay thế vì chưa có tài liệu chính thức xác nhận. HIS hiện cũng chưa có bằng chứng cấp phát hoặc bán thuốc đáng tin cậy cho đối soát tự động. Cần đối chiếu thủ công và tích hợp nghiệp vụ này trước khi mở hủy quốc gia. Yêu cầu thay thế lưu trên đơn cũ; chưa phát hành đơn mới thay thế.

## Dữ liệu và kiểm thử

- Đơn không kèm mã thuốc quốc gia, mã điều trị, chẩn đoán ICD, ngày sinh hoặc địa chỉ sẽ không được hoàn tất. Trẻ dưới 72 tháng cần đủ thông tin giám hộ. Nếu địa chỉ người giám hộ chưa có, cần bổ sung qua quy trình quản lý hồ sơ được cấp quyền.
- Kết nối và dữ liệu đóng gói được mã hóa khi lưu. Sao lưu khóa ứng dụng theo quy trình quản trị. React chỉ nhận thông tin cấu hình được phép hiển thị; nhật ký không lưu payload, token, mật khẩu hoặc phản hồi bệnh nhân.
- Các bài kiểm thử dùng HTTP giả lập. Chạy `php artisan test --filter=NationalPrescriptionTest`. Kiểm tra thành công, từ chối, refresh token, timeout, gửi trùng, hủy và cách ly cơ sở.
