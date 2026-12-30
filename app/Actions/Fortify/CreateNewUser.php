<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Models\Config;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules, ProfileValidationRules;

    /**
     * Validate and create a newly registered user.
     *
     * @param  array<string, string>  $input
     */
    public function create(array $input): User
    {
        if (is_string($input['email'] ?? null)) {
            $input['email'] = Str::lower(trim($input['email']));
        }

        if (is_string($input['so_dien_thoai'] ?? null)) {
            $input['so_dien_thoai'] = preg_replace('/[ .-]+/', '', trim($input['so_dien_thoai']));
        }

        $data = Validator::make($input, [
            ...$this->profileRules(),
            'so_dien_thoai' => ['bail', 'required', 'string', 'regex:/^(?:0|\+84)[1-9][0-9]{8,9}$/D'],
            'ten_phong_kham' => ['required', 'string', 'max:255'],
            'dia_chi_phong_kham' => ['required', 'string', 'max:500'],
            'password' => $this->passwordRules(),
            'password_confirmation' => ['required', 'string'],
            'terms' => ['accepted'],
        ], [
            'name.required' => 'Vui lòng nhập họ và tên.',
            'name.max' => 'Họ và tên không được vượt quá 255 ký tự.',
            'so_dien_thoai.required' => 'Vui lòng nhập số điện thoại.',
            'so_dien_thoai.regex' => 'Nhập số điện thoại Việt Nam hợp lệ, ví dụ 0912 345 678.',
            'ten_phong_kham.required' => 'Vui lòng nhập tên phòng khám.',
            'ten_phong_kham.max' => 'Tên phòng khám không được vượt quá 255 ký tự.',
            'dia_chi_phong_kham.required' => 'Vui lòng nhập địa chỉ phòng khám.',
            'dia_chi_phong_kham.max' => 'Địa chỉ phòng khám không được vượt quá 500 ký tự.',
            'email.required' => 'Vui lòng nhập email.',
            'email.email' => 'Địa chỉ email không hợp lệ.',
            'email.max' => 'Email không được vượt quá 255 ký tự.',
            'email.unique' => 'Email này đã được sử dụng.',
            'password.required' => 'Vui lòng nhập mật khẩu.',
            'password.min' => 'Mật khẩu phải có ít nhất :min ký tự.',
            'password.confirmed' => 'Mật khẩu xác nhận không khớp.',
            'password_confirmation.required' => 'Vui lòng nhập lại mật khẩu.',
            'terms.accepted' => 'Bạn cần đồng ý với điều khoản sử dụng để đăng ký.',
        ])->validate();

        return DB::transaction(function () use ($data) {
            $now = now();
            $facilityId = DB::table('CSYT')->insertGetId([
                'tencsyt' => $data['ten_phong_kham'],
                'diachi' => $data['dia_chi_phong_kham'],
                'sodienthoai' => $data['so_dien_thoai'],
                'email' => $data['email'],
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            Config::initializeManualPrescription($facilityId);

            return User::query()->forceCreate([
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => $data['password'],
                'so_dien_thoai' => $data['so_dien_thoai'],
                'ten_phong_kham' => $data['ten_phong_kham'],
                'dia_chi_phong_kham' => $data['dia_chi_phong_kham'],
                'terms_accepted_at' => $now,
                'csytid' => $facilityId,
            ]);
        }, 3);
    }
}
