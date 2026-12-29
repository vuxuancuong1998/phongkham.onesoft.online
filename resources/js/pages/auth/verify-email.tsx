import { Form, Head, Link, usePage } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { logout } from '@/routes';
import { send } from '@/routes/verification';
import type { Auth } from '@/types/auth';

export default function VerifyEmail({ status }: { status?: string }) {
    const { auth } = usePage<{ auth: Auth }>().props;

    return (
        <>
            <Head title="Xác minh email" />
            <div className="space-y-4 text-center text-sm">
                <p>Kiểm tra hộp thư <strong className="break-all">{auth.user.email}</strong> và mở liên kết xác minh. Nếu chưa thấy email, hãy kiểm tra thư rác hoặc yêu cầu gửi lại.</p>
                {status === 'verification-link-sent' && (
                    <p role="status" className="font-medium text-emerald-700 dark:text-emerald-300">
                        Đã yêu cầu gửi lại liên kết xác minh.
                    </p>
                )}
            </div>
            <Form {...send.form()} className="space-y-4 text-center">
                {({ processing }) => (
                    <>
                        <Button type="submit" disabled={processing} className="min-h-11 w-full bg-[#0369a1] text-white hover:bg-[#075985]">
                            {processing && <Spinner />} Gửi lại email xác minh
                        </Button>
                        <Link href={logout()} as="button" className="text-sm underline">Đăng xuất</Link>
                    </>
                )}
            </Form>
        </>
    );
}

VerifyEmail.layout = {
    title: 'Xác minh email',
    description: 'Chỉ còn một bước để hoàn tất đăng ký.',
};
