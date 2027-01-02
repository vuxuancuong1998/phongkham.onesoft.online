# Thiết kế HIS cho phòng khám

Bản thiết kế dùng Laravel 13, Fortify, Inertia và React 19. Mẫu giao diện mở trực tiếp trong trình duyệt tại [his-prototype.html](his-prototype.html). Tên người, thuốc và số liệu trong mẫu đều là dữ liệu giả.

## Cơ sở dữ liệu phát triển

- [Mở os_his trong phpMyAdmin](http://127.0.0.1/phpmyadmin/index.php?route=/database/structure&db=os_his).
- XAMPP cung cấp MariaDB 10.11 trên `127.0.0.1:3306`. Laravel dùng driver `mysql`, tài khoản riêng `os_his_app` và mật khẩu trong `.env`.
- MySQL portable ở cổng 3307 là một máy chủ riêng. Hướng dẫn này dùng cơ sở dữ liệu XAMPP.
- Các bảng HIS bên dưới là mô hình đề xuất. Laravel cần nạp được `pdo_mysql` để chạy migration.

## Màn hình và quyền

| Màn hình       | Tác vụ                                                                                            | Quyền phía Laravel                                                    |
| -------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Đăng nhập      | Email, mật khẩu, đặt lại mật khẩu                                                                 | Fortify, giới hạn số lần thử. Quản trị viên cấp tài khoản nhân viên.  |
| Tổng quan      | Ca chờ, ca đang khám, đơn chờ cấp, tồn dưới ngưỡng                                                | Lọc dữ liệu theo vai trò và kho được phân công.                       |
| Khám bệnh      | Tìm hoặc lập hồ sơ, tạo lượt khám, nhập sinh hiệu, triệu chứng, dị ứng, chẩn đoán và lưu          | Lễ tân tạo lượt khám. Bác sĩ phụ trách xem và cập nhật phần lâm sàng. |
| Kê đơn         | Chọn thuốc theo số GPLH hoặc tên, nhập liều, đường dùng, tần suất, số ngày, số lượng và hướng dẫn | Bác sĩ lập và xác nhận đơn. Dược sĩ xem đơn đã xác nhận để cấp.       |
| Kho thuốc      | Tra cứu tồn theo kho, mặt hàng, lô và hạn dùng. Xem sổ giao dịch và xử lý cấp thuốc               | Dược sĩ xem và thực hiện xuất kho trong phạm vi được phân công.       |
| Nhập thuốc     | Nhập nhà cung cấp, chứng từ, mặt hàng, số lô, hạn dùng, đơn vị, số lượng và đơn giá               | Nhân viên kho lưu nháp. Người có quyền xác nhận ghi sổ.               |
| Danh mục thuốc | Tra cứu tên, hoạt chất, hàm lượng, dạng bào chế, số GPLH, nguồn và ngày đồng bộ                   | Nhân viên tra cứu theo vai trò. Quản trị dữ liệu duyệt cập nhật.      |

## Luồng nghiệp vụ

1. Lễ tân tìm bệnh nhân theo mã hồ sơ, đối chiếu danh tính và tạo lượt **Chờ khám**. Bác sĩ nhận lượt, chuyển thành **Đang khám**, ghi chẩn đoán rồi **Hoàn tất**. Nếu hủy, lưu lý do và người thực hiện.
2. Bác sĩ tạo đơn nháp từ lượt khám. Khi xác nhận, lưu bản chụp tên thuốc, số GPLH, hàm lượng, đơn vị và hướng dẫn đã kê. Sửa đơn đã xác nhận bằng phiên bản thay thế có liên kết với đơn cũ.
3. Dược sĩ mở đơn đã xác nhận, chọn lô đủ tồn và ưu tiên hạn dùng gần nhất trong số lô đủ điều kiện. Chỉ ghi giảm tồn khi cấp thuốc thành công. Cấp từng phần ghi nhận số còn lại theo từng dòng đơn.
4. Nhập kho ở trạng thái nháp cho đến khi xác nhận. Khi ghi sổ, cập nhật tồn theo lô trong cùng giao dịch với sổ kho. Hủy hoặc sửa phiếu đã ghi sổ bằng giao dịch đảo có lý do và quyền phù hợp.

## Mô hình dữ liệu

| Bảng                                                      | Trường và ràng buộc chính                                                                                                      |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `users`, `roles`, `role_user`                             | Nhân viên, vai trò, phạm vi kho. Dùng Laravel Policies cho từng hồ sơ và thao tác.                                             |
| `patients`, `encounters`                                  | Mã hồ sơ duy nhất, mã lượt khám duy nhất, bác sĩ phụ trách, sinh hiệu, trạng thái và mốc thời gian.                            |
| `drug_catalog`, `drug_catalog_versions`                   | Nguồn, số GPLH chuẩn hóa, tên, hoạt chất, hàm lượng, dạng thuốc, quy cách, trạng thái đối chiếu, ngày lấy và lịch sử thay đổi. |
| `prescriptions`, `prescription_items`                     | Lượt khám, người kê, trạng thái, phiên bản thay thế, chỉ dẫn và bản chụp thông tin thuốc.                                      |
| `warehouses`, `suppliers`, `stock_items`, `stock_batches` | Mã nội bộ liên kết danh mục, đơn vị tồn cơ sở, quy đổi, số lô, hạn dùng và số tồn.                                             |
| `stock_receipts`, `stock_receipt_items`                   | Số phiếu, chứng từ, kho, nhà cung cấp và các dòng nhận thuốc.                                                                  |
| `dispensations`, `dispensation_items`, `stock_movements`  | Cấp thuốc theo dòng đơn và lô, bút toán tăng hoặc giảm, khóa chống ghi trùng, liên kết với chứng từ nguồn.                     |
| `catalog_imports`, `audit_events`                         | Lịch sử lần nhập danh mục, kết quả duyệt, người thực hiện, đối tượng và thời điểm thao tác.                                    |

Số lượng dùng kiểu decimal theo đơn vị cơ sở, kể cả khi nhập theo hộp hoặc vỉ. Khi xác nhận nhập hoặc cấp, khóa các dòng tồn liên quan trong giao dịch, kiểm tra tồn âm và xử lý an toàn nếu người dùng gửi lại. Ghi nhật ký thao tác theo định danh nội bộ, giới hạn quyền truy cập nhật ký và tránh đưa nội dung hồ sơ vào log kỹ thuật.

## Danh mục từ Cục Quản lý Dược

Nguồn đối chiếu là cổng công bố giấy đăng ký thuốc của Cục Quản lý Dược. Cổng mô tả dữ liệu cấp gốc và cho biết danh mục đó chưa bao quát mọi đính chính, thay đổi, bổ sung và thu hồi. Trạng thái trong HIS cần hiển thị nguồn, thời điểm kiểm tra và mức độ đối chiếu. [Cổng công bố giấy đăng ký thuốc](https://dichvucong.dav.gov.vn/congbothuoc/index)

Chưa xác minh được API công khai chính thức. Thiết kế nhập qua tệp chính thức được phép sử dụng hoặc API được cấp quyền. Mỗi lần nhập đi qua vùng đối soát, chuẩn hóa số GPLH, hiển thị bản ghi mới hoặc thay đổi, cho duyệt rồi mới công bố. Bản ghi thiếu hoặc mâu thuẫn đưa vào danh sách xử lý. Khi nguồn lỗi, giữ phiên bản đã duyệt và đánh dấu dữ liệu đã cũ. Chỉ đồng bộ thông tin thuốc.

## Quy tắc giao diện và nghiệm thu

- Dùng nền sáng, xanh teal cho hành động chính, thang khoảng cách 4/8 px, chữ 16 px và bảng dày 14 px. Trạng thái có nhãn. Focus hiển thị khi dùng bàn phím.
- Tổng quan lấy mốc ngày theo `Asia/Ho_Chi_Minh`. Ca chờ và ca đang khám lấy từ lượt trong ngày. Đơn chờ cấp gồm đơn đã xác nhận còn số lượng chưa cấp trong phạm vi xem. Tồn dưới ngưỡng đếm mặt hàng có cấu hình ngưỡng tại kho đã chọn. Mỗi thẻ mở danh sách tương ứng, giữ bộ lọc và phân biệt số 0 với lỗi tải.
- Kiểm tra quyền truy cập trực tiếp theo URL, xác nhận phiếu hai lần, cấp đồng thời cùng lô, đổi đơn vị nhập, cấp một phần, dữ liệu nguồn trùng số GPLH và đồng bộ bị gián đoạn.
- Mẫu giao diện dùng điều hướng tương tác và dữ liệu mẫu. Bước triển khai là viết migrations và Policies, xây luồng khám và đơn, tích hợp giao dịch kho rồi nối nguồn danh mục đã xác thực.
