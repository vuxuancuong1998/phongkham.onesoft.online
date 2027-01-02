import { Form, Head, Link, usePage } from '@inertiajs/react';
import { BadgeCheck, Mail, UserRound } from 'lucide-react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import DeleteUser from '@/components/delete-user';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { notice, send } from '@/routes/verification';
import type { Auth } from '@/types';

export default function Profile({
    mustVerifyEmail,
    status,
}: {
    mustVerifyEmail: boolean;
    status?: string;
}) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const verified = Boolean(auth.user.email_verified_at);

    return (
        <>
            <Head title="Hồ sơ tài khoản" />

            <section className="his-settings-panel">
                <div className="his-settings-profile-heading">
                    <span className="his-settings-profile-icon">
                        <UserRound size={24} aria-hidden="true" />
                    </span>
                    <Heading
                        variant="small"
                        title="Hồ sơ cá nhân"
                        description="Cập nhật họ tên hiển thị và email dùng để đăng nhập."
                    />
                </div>

                <Form
                    {...ProfileController.update.form()}
                    options={{ preserveScroll: true }}
                    className="his-settings-form"
                >
                    {({ processing, errors }) => (
                        <>
                            <div className="grid gap-2">
                                <Label htmlFor="name">Họ và tên</Label>
                                <Input
                                    id="name"
                                    name="name"
                                    defaultValue={auth.user.name}
                                    required
                                    autoComplete="name"
                                    placeholder="Ví dụ: Nguyễn Văn An"
                                    aria-invalid={Boolean(errors.name)}
                                    aria-describedby={
                                        errors.name
                                            ? 'profile-name-error'
                                            : undefined
                                    }
                                />
                                <InputError
                                    id="profile-name-error"
                                    message={errors.name}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="email">Địa chỉ email</Label>
                                <Input
                                    id="email"
                                    name="email"
                                    type="email"
                                    defaultValue={auth.user.email}
                                    required
                                    autoComplete="username"
                                    placeholder="Ví dụ: bacsi@phongkham.vn"
                                    aria-invalid={Boolean(errors.email)}
                                    aria-describedby={
                                        errors.email
                                            ? 'profile-email-error'
                                            : undefined
                                    }
                                />
                                <InputError
                                    id="profile-email-error"
                                    message={errors.email}
                                />
                            </div>

                            {mustVerifyEmail && (
                                <div
                                    className="his-settings-verification"
                                    data-verified={verified}
                                >
                                    {verified ? (
                                        <BadgeCheck
                                            size={18}
                                            aria-hidden="true"
                                        />
                                    ) : (
                                        <Mail size={18} aria-hidden="true" />
                                    )}
                                    <div>
                                        <p>
                                            {verified
                                                ? 'Email đã xác minh'
                                                : 'Email chưa được xác minh'}
                                        </p>
                                        {!verified && (
                                            <Link
                                                href={send()}
                                                as="button"
                                                className="his-settings-text-button"
                                            >
                                                Gửi mã xác minh
                                            </Link>
                                        )}
                                        {!verified && (
                                            <Link
                                                href={notice()}
                                                className="his-settings-text-button ml-3"
                                            >
                                                Nhập mã
                                            </Link>
                                        )}
                                        {status ===
                                            'verification-code-failed' &&
                                            !verified && (
                                                <p role="alert">
                                                    Gửi mã chưa thành công. Vui
                                                    lòng thử lại sau.
                                                </p>
                                            )}
                                        {status === 'verification-code-sent' &&
                                            !verified && (
                                                <p role="status">Đã gửi mã.</p>
                                            )}
                                    </div>
                                </div>
                            )}

                            <div className="his-settings-form-actions">
                                <Button
                                    type="submit"
                                    disabled={processing}
                                    data-test="update-profile-button"
                                >
                                    {processing ? 'Đang lưu…' : 'Lưu thay đổi'}
                                </Button>
                            </div>
                        </>
                    )}
                </Form>
            </section>

            <DeleteUser />
        </>
    );
}
