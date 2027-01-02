# Laravel, React và MySQL trong CareOne

Dự án dùng Laravel React Starter Kit chính thức. Laravel xử lý route, xác thực và dữ liệu. Inertia chuyển tên trang cùng dữ liệu từ Laravel sang React. React dùng TypeScript, và Vite biên dịch JavaScript cùng CSS.

## Chạy trên Windows

PHP, Composer và MySQL portable của máy này nằm trong `.local/`. Chạy các lệnh từ `D:\OS.HIS`.

Laravel đang trỏ đến cơ sở dữ liệu `os_his` của XAMPP tại `127.0.0.1:3306`. [Mở trong phpMyAdmin](http://127.0.0.1/phpmyadmin/index.php?route=/database/structure&db=os_his). MySQL portable ở cổng `3307` là một máy chủ riêng.

Môi trường dùng Laravel **13.49.0**, React **19.3.1** và PHP **8.5.12** của XAMPP. PHP của XAMPP đã nạp được `pdo_mysql` và chạy migration xác thực trên cơ sở dữ liệu `os_his`.

1. Bật MySQL trong XAMPP Control Panel nếu chưa chạy. Bật Apache để mở phpMyAdmin.

2. Mở PowerShell thứ hai để chạy Laravel. Mật khẩu của tài khoản MySQL cục bộ nằm trong `.env`.

    ```powershell
    $env:Path = "C:\xampp\php;$env:Path"
    php -m | Select-String 'mbstring|pdo_mysql'
    php artisan migrate
    php artisan serve --host=127.0.0.1 --port=8010
    ```

3. Mở PowerShell thứ ba để bật cập nhật giao diện khi sửa mã.

    ```powershell
    $env:Path = "C:\xampp\php;$env:Path"
    npm.cmd run dev
    ```

4. Mở [trang đăng nhập CareOne](http://127.0.0.1:8010/login). Tài khoản thử nghiệm trên máy này nằm trong `.local/his-login.txt`. Nếu đã chạy `npm.cmd run build`, Laravel có thể phục vụ giao diện đã biên dịch mà không cần tiến trình Vite.

Khi chuyển source sang máy khác, cài PHP tương thích với `composer.lock` và bật `pdo_mysql`, cài Composer, Node.js và MySQL. Tạo cơ sở dữ liệu và tài khoản cho ứng dụng, sao chép `.env.example` thành `.env` rồi điền thông tin kết nối. Chạy `composer install`, `npm ci`, `php artisan key:generate`, `php artisan migrate` và `npm run build`. Giữ `.env` ngoài kho Git.

## Luồng đọc trang

1. Trình duyệt gửi `GET /` đến `public/index.php`.
2. `bootstrap/app.php` nạp middleware và các route web. `routes/web.php` yêu cầu đăng nhập và xác minh email trước khi vào `/dashboard` hoặc các đường dẫn `/his/...`.
3. Với lần tải đầu tiên, Inertia dùng `resources/views/app.blade.php` để trả HTML, dữ liệu trang và điểm vào JavaScript.
4. `resources/js/app.tsx` khởi tạo Inertia. Laravel gửi tên phân hệ trong prop `section` cho `resources/js/pages/his/workspace.tsx`. Trang này chọn component tương ứng trong `resources/js/pages/his/modules/`.
5. `resources/js/layouts/his-layout.tsx` ghép thanh tài khoản, menu và chân trang dùng chung. Những khối này cùng với bảng tra cứu và biểu mẫu nháp nằm trong `resources/js/components/his/`. CSS dành riêng cho HIS nằm trong `resources/css/his.css`.

Các phân hệ HIS hiện dùng dữ liệu minh họa để thử tìm kiếm, chọn bản ghi và xem lại biểu mẫu. Chọn tệp ở màn hình nhập tồn chỉ hiện tên tệp trong trình duyệt. Các thao tác này chưa lưu vào MySQL.

## Luồng cập nhật hồ sơ

1. `resources/js/pages/settings/profile.tsx` gửi biểu mẫu đến route `PATCH /settings/profile`.
2. `routes/settings.php` yêu cầu đăng nhập và chuyển request đến `ProfileController::update()`.
3. `app/Http/Requests/Settings/ProfileUpdateRequest.php` kiểm tra dữ liệu. Controller lấy người dùng hiện tại và lưu qua model Eloquent `app/Models/User.php` vào bảng `users` trong MySQL.
4. Controller chuyển hướng về trang hồ sơ. Inertia đọc dữ liệu mới và cập nhật giao diện.

## Nơi chỉnh sửa theo nhu cầu

| Công việc                                               | Tệp hoặc thư mục                                                                         |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Thêm URL và phân quyền                                  | `routes/web.php`, `routes/settings.php`                                                  |
| Thay đổi đăng ký, đăng nhập, đặt lại mật khẩu           | `config/fortify.php`, `app/Providers/FortifyServiceProvider.php`, `app/Actions/Fortify/` |
| Thay đổi truy vấn hoặc cấu trúc dữ liệu                 | `app/Models/`, `database/migrations/`                                                    |
| Thêm màn hình hoặc chỉnh thành phần giao diện           | `resources/js/pages/`, `resources/js/components/`, `resources/js/layouts/`               |
| Thay đổi dữ liệu chia sẻ giữa các trang Inertia         | `app/Http/Middleware/HandleInertiaRequests.php`                                          |
| Điều chỉnh build và các hàm gọi route do Wayfinder sinh | `vite.config.ts`. Sửa route PHP rồi chạy lại Vite thay vì sửa tệp sinh tự động.          |

- [Laravel React Starter Kit chính thức](https://github.com/laravel/react-starter-kit)
- [Tài liệu Laravel 13 về starter kit](https://laravel.com/php/docs/13.x/starter-kits)
- [Tài liệu React](https://react.dev/)
