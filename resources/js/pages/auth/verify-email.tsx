import { Form, Head, Link, usePage } from '@inertiajs/react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { logout } from '@/routes';
import { send, verify } from '@/routes/verification';
import type { Auth } from '@/types/auth';

export default function VerifyEmail({ status }: { status?: string }) {
    const { auth } = usePage<{ auth: Auth }>().props;

    return (
        <>
            <Head title="Xác minh email" />
            <div className="space-y-2 text-sm">
                <p>
                    Nhập mã 6 chữ số gửi tới{' '}
                    <strong className="break-all">{auth.user.email}</strong>. Mã
                    có hiệu lực 5 phút.
                </p>
                {status === 'verification-code-sent' && (
                    <p role="status">Đã gửi mã mới. Hãy kiểm tra hộp thư.</p>
                )}
                {status === 'verification-code-failed' && (
                    <p role="alert">
                        Gửi mã chưa thành công. Vui lòng thử lại sau.
                    </p>
                )}
            </div>
            <Form {...verify.form()} className="space-y-4">
                {({ errors, processing }) => (
                    <>
                        <div className="grid gap-2">
                            <Label htmlFor="email-verification-code">
                                Mã xác minh
                            </Label>
                            <Input
                                id="email-verification-code"
                                name="code"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                pattern="[0-9]{6}"
                                minLength={6}
                                maxLength={6}
                                required
                                autoFocus
                                placeholder="Nhập 6 chữ số"
                                aria-invalid={Boolean(errors.code)}
                                aria-describedby={
                                    errors.code ? 'email-code-error' : undefined
                                }
                            />
                            <InputError
                                id="email-code-error"
                                message={errors.code}
                            />
                        </div>
                        <Button
                            type="submit"
                            disabled={processing}
                            className="min-h-11 w-full bg-[#0369a1] text-white hover:bg-[#075985]"
                        >
                            {processing && <Spinner />} Xác minh và vào hệ thống
                        </Button>
                    </>
                )}
            </Form>
            <Form
                {...send.form()}
                className="flex flex-wrap items-center justify-between gap-3 text-sm"
            >
                {({ processing }) => (
                    <>
                        <button
                            type="submit"
                            disabled={processing}
                            className="underline disabled:opacity-60"
                        >
                            {processing ? 'Đang gửi…' : 'Gửi mã mới'}
                        </button>
                        <Link href={logout()} as="button" className="underline">
                            Đăng xuất
                        </Link>
                    </>
                )}
            </Form>
        </>
    );
}

VerifyEmail.layout = {
    title: 'Xác minh email',
    description: 'Xác minh địa chỉ email để vào CareOne.',
};
