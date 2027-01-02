# Dữ liệu chỉ định và kết quả khám

Ba tab dùng chung lượt `khambenh` đang mở. Bác sĩ lấy từ `khambenh.nguoi_kham_id`. Chẩn đoán chính lấy từ `khambenh.icd_chinh_id` và `DMC_ICD`. Chẩn đoán kèm theo, sinh tồn và nội dung khám lấy từ dữ liệu đã lưu trong `khambenh`. Các trường lấy sang tab chỉ định hoặc tổng hợp ở chế độ chỉ đọc.

## Bảng mới

| Bảng                     | Nội dung và liên kết                                                                                                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `phieu_chidinh`          | Lượt khám, người lập, loại phiếu, thời điểm lập, lời dặn và hẹn khám nếu là đơn thuốc. Mỗi yêu cầu lưu có một khóa duy nhất để tránh tạo phiếu trùng khi gửi lại.                   |
| `chitiet_chidinh_dichvu` | Các dòng của phiếu dịch vụ, liên kết `DMC_DICHVU`. Lưu mã, tên, đơn vị tính, số lượng, đơn giá, thành tiền, ghi chú, loại mẫu, phòng thực hiện và vị trí phẫu thuật hoặc thủ thuật. |
| `chitiet_chidinh_thuoc`  | Các dòng của phiếu thuốc, vật tư, liên kết `DMC_DUC_DUOC`. Lưu mã, tên, đơn vị, đường dùng, số ngày, số lượng, liều theo thời điểm, cách dùng, ghi chú, đơn giá và thành tiền.      |
| `mau_chidinh`            | Mẫu dịch vụ và mẫu thuốc thuộc từng cơ sở y tế. Một mẫu được xác định bởi cơ sở, loại phiếu và tên mẫu. Ghi chú riêng của dòng chỉ định không được đưa vào mẫu.                     |

Đơn giá được lấy tại máy chủ từ danh mục và chụp lại khi lưu phiếu. Báo cáo giữ giá đã lưu ngay cả khi danh mục đổi giá. Công khám lấy từ các dịch vụ đang hoạt động thuộc nhóm `KB`. Lượt khám mới mặc định lấy ID dịch vụ nhỏ nhất trong nhóm và lưu tên, giá tại `khambenh`. Nhóm `KB` không nằm trong danh sách chỉ định dịch vụ để tránh thu trùng công khám.

Tổng chi phí của mã BA gồm công khám, dịch vụ và thuốc/vật tư đã chỉ định. Khi thuốc chưa có giá bán, thành tiền dòng đó để trống và tổng các khoản đã có giá được ghi là tạm tính.

## Luồng trên màn hình

1. Lưu hồ sơ để có lượt khám và lưu Khám lâm sàng để các tab nhận được dữ liệu chẩn đoán.
2. Trong Chỉ định dịch vụ, chọn dịch vụ từ ô tìm theo mã hoặc tên, nhập các thông tin cần thiết trên dòng và bấm Lưu. Dữ liệu xuất hiện trong Danh sách dịch vụ đã chỉ định.
3. Trong Chỉ định thuốc, vật tư, bấm Thêm dòng, chọn mặt hàng, nhập thông tin kê đơn và bấm Lưu. Chọn Đơn cũ để đọc lại phiếu của lượt đang mở.
4. Tab Kết quả khám tổng hợp đọc hồ sơ lâm sàng, các phiếu dịch vụ và các đơn thuốc của lượt. Ô chuyên khoa, BHYT và thông tin ra viện chỉ có thể hiện giá trị khi có nguồn nghiệp vụ tương ứng.

## Route Laravel

- `GET /his/kham-benh/luot-kham/{exam}/chi-dinh` lấy dữ liệu lâm sàng, phiếu đã lưu, mẫu, danh mục và tổng giá trị chỉ định.
- `POST /his/kham-benh/luot-kham/{exam}/chi-dinh/{type}` lưu phiếu và các dòng trong cùng giao dịch.
- `POST /his/kham-benh/luot-kham/{exam}/mau-chi-dinh/{type}` lưu mẫu cho cơ sở y tế.

`type` nhận `dich_vu` hoặc `thuoc`. Tài khoản chỉ tra cứu lượt khám thuộc cơ sở y tế của mình. Người phụ trách lượt khám được phép lập phiếu. Kê đơn ghi nhận chỉ định và chưa trừ tồn kho. In phiếu, ký số, gói dịch vụ, phác đồ, quyết toán BHYT và cấp phát thuốc cần nguồn hoặc quy trình riêng.
