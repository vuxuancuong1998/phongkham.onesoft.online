import { Head, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { login } from '@/routes';
import { store } from '@/routes/register';

export default function Register({ passwordRules }: { passwordRules: string }) {
    const minimum = Number(/minlength:\s*(\d+)/.exec(passwordRules)?.[1] ?? 8);
    const form = useForm({
        name: '',
        so_dien_thoai: '',
        ten_phong_kham: '',
        dia_chi_phong_kham: '',
        email: '',
        password: '',
        password_confirmation: '',
        terms: false,
    });

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (form.processing) return;
        if (form.data.password !== form.data.password_confirmation) {
            form.setError(
                'password_confirmation',
                'Mật khẩu xác nhận không khớp.',
            );
            document.getElementById('password_confirmation')?.focus();
            return;
        }
        form.post(store.url(), {
            onSuccess: () => form.reset('password', 'password_confirmation'),
            onError: (errors) => {
                const first = Object.keys(errors)[0];
                if (first) document.getElementById(first)?.focus();
            },
        });
    }

    return (
        <>
            <Head title="Đăng ký tài khoản" />
            <form onSubmit={submit} className="flex flex-col gap-5">
                <div className="grid gap-2">
                    <Label htmlFor="name">Họ và tên</Label>
                    <Input
                        id="name"
                        name="name"
                        required
                        maxLength={255}
                        autoComplete="name"
                        placeholder="VD: Nguyễn Văn An"
                        value={form.data.name}
                        onChange={(event) =>
                            form.setData('name', event.target.value)
                        }
                        aria-invalid={!!form.errors.name}
                        aria-describedby={
                            form.errors.name ? 'name-error' : undefined
                        }
                    />
                    <InputError id="name-error" message={form.errors.name} />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="so_dien_thoai">Số điện thoại</Label>
                    <Input
                        id="so_dien_thoai"
                        name="so_dien_thoai"
                        type="tel"
                        required
                        maxLength={24}
                        autoComplete="tel"
                        placeholder="VD: 0912 345 678"
                        value={form.data.so_dien_thoai}
                        onChange={(event) =>
                            form.setData('so_dien_thoai', event.target.value)
                        }
                        aria-invalid={!!form.errors.so_dien_thoai}
                        aria-describedby={
                            form.errors.so_dien_thoai
                                ? 'phone-error'
                                : undefined
                        }
                    />
                    <InputError
                        id="phone-error"
                        message={form.errors.so_dien_thoai}
                    />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="ten_phong_kham">Tên phòng khám</Label>
                    <Input
                        id="ten_phong_kham"
                        name="ten_phong_kham"
                        required
                        maxLength={255}
                        autoComplete="organization"
                        placeholder="VD: Phòng khám An Tâm"
                        value={form.data.ten_phong_kham}
                        onChange={(event) =>
                            form.setData('ten_phong_kham', event.target.value)
                        }
                        aria-invalid={!!form.errors.ten_phong_kham}
                        aria-describedby={
                            form.errors.ten_phong_kham
                                ? 'clinic-error'
                                : undefined
                        }
                    />
                    <InputError
                        id="clinic-error"
                        message={form.errors.ten_phong_kham}
                    />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="dia_chi_phong_kham">
                        Địa chỉ phòng khám
                    </Label>
                    <textarea
                        id="dia_chi_phong_kham"
                        name="dia_chi_phong_kham"
                        required
                        maxLength={500}
                        autoComplete="street-address"
                        rows={2}
                        placeholder="Số nhà 454 - Phường Kon Tum - Tỉnh Quảng Ngãi"
                        className="w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
                        value={form.data.dia_chi_phong_kham}
                        onChange={(event) =>
                            form.setData(
                                'dia_chi_phong_kham',
                                event.target.value,
                            )
                        }
                        aria-invalid={!!form.errors.dia_chi_phong_kham}
                        aria-describedby={
                            form.errors.dia_chi_phong_kham
                                ? 'address-error'
                                : undefined
                        }
                    />
                    <InputError
                        id="address-error"
                        message={form.errors.dia_chi_phong_kham}
                    />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                        id="email"
                        name="email"
                        type="email"
                        required
                        maxLength={255}
                        autoComplete="email"
                        placeholder="VD: ten@example.com"
                        value={form.data.email}
                        onChange={(event) =>
                            form.setData('email', event.target.value)
                        }
                        aria-invalid={!!form.errors.email}
                        aria-describedby="email-hint email-error"
                    />
                    <p
                        id="email-hint"
                        className="text-sm text-muted-foreground"
                    >
                        Mã xác minh 6 chữ số sẽ được gửi đến địa chỉ này.
                    </p>
                    <InputError id="email-error" message={form.errors.email} />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="password">Mật khẩu</Label>
                    <PasswordInput
                        id="password"
                        name="password"
                        required
                        minLength={minimum}
                        autoComplete="new-password"
                        passwordrules={passwordRules}
                        placeholder={`Nhập ít nhất ${minimum} ký tự`}
                        value={form.data.password}
                        onChange={(event) =>
                            form.setData('password', event.target.value)
                        }
                        aria-invalid={!!form.errors.password}
                        aria-describedby="password-hint password-error"
                    />
                    <p
                        id="password-hint"
                        className="text-sm text-muted-foreground"
                    >
                        Dùng ít nhất {minimum} ký tự.
                    </p>
                    <InputError
                        id="password-error"
                        message={form.errors.password}
                    />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="password_confirmation">
                        Nhập lại mật khẩu
                    </Label>
                    <PasswordInput
                        id="password_confirmation"
                        name="password_confirmation"
                        required
                        autoComplete="new-password"
                        placeholder="Nhập lại mật khẩu vừa tạo"
                        value={form.data.password_confirmation}
                        onChange={(event) =>
                            form.setData(
                                'password_confirmation',
                                event.target.value,
                            )
                        }
                        aria-invalid={!!form.errors.password_confirmation}
                        aria-describedby={
                            form.errors.password_confirmation
                                ? 'password_confirmation-error'
                                : undefined
                        }
                    />
                    <InputError
                        id="password_confirmation-error"
                        message={form.errors.password_confirmation}
                    />
                </div>
                <div className="grid gap-2">
                    <div className="flex items-start gap-3 text-sm">
                        <input
                            id="terms"
                            name="terms"
                            type="checkbox"
                            required
                            className="mt-0.5 size-4 accent-[#0369a1]"
                            checked={form.data.terms}
                            onChange={(event) =>
                                form.setData('terms', event.target.checked)
                            }
                            aria-invalid={!!form.errors.terms}
                            aria-describedby={
                                form.errors.terms ? 'terms-error' : undefined
                            }
                        />
                        <div>
                            <label htmlFor="terms">Tôi đồng ý với </label>
                            <a
                                href="/dieu-khoan-su-dung"
                                target="_blank"
                                rel="noopener"
                                className="font-medium text-[#0369a1] underline"
                            >
                                Điều khoản sử dụng
                                <span className="sr-only">
                                    {' '}
                                    (mở trong tab mới)
                                </span>
                            </a>
                        </div>
                    </div>
                    <InputError id="terms-error" message={form.errors.terms} />
                    <p className="text-sm text-muted-foreground">
                        Xem cách CareOne xử lý thông tin đăng ký trong{' '}
                        <a
                            href="/chinh-sach-bao-mat"
                            target="_blank"
                            rel="noopener"
                            className="font-medium text-[#0369a1] underline"
                        >
                            Chính sách bảo mật
                            <span className="sr-only"> (mở trong tab mới)</span>
                        </a>
                        .
                    </p>
                </div>
                <Button
                    type="submit"
                    className="min-h-11 w-full bg-[#0369a1] text-white hover:bg-[#075985]"
                    disabled={form.processing}
                    data-test="register-user-button"
                >
                    {form.processing && <Spinner />}{' '}
                    {form.processing ? 'Đang đăng ký…' : 'Đăng ký'}
                </Button>
                <p className="text-center text-sm text-muted-foreground">
                    Đã có tài khoản?{' '}
                    <TextLink href={login()}>Đăng nhập</TextLink>
                </p>
            </form>
        </>
    );
}

Register.layout = {
    title: 'Đăng ký tài khoản',
    description: 'Đăng ký cơ sở y tế và xác minh email để vào hệ thống.',
};
