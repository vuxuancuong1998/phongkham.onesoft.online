import { Form, Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { AdminLayout, EnterClinic } from './layout';

type RecordDetail = {
    id: number;
    name?: string;
    email: string | null;
    email_verified_at?: string | null;
    so_dien_thoai?: string | null;
    is_admin?: boolean;
    locked_at?: string | null;
    created_at?: string | null;
    tencsyt?: string | null;
    diachi?: string | null;
    sodienthoai?: string | null;
};

export default function AdminDetail({
    kind,
    record,
    clinic,
    accountsCount,
    patientsCount,
}: {
    kind: 'account' | 'clinic';
    record: RecordDetail;
    clinic?: { id: number; tencsyt: string } | null;
    accountsCount?: number;
    patientsCount?: number;
}) {
    const [resetOpen, setResetOpen] = useState(false);
    const isAccount = kind === 'account';
    const section = isAccount ? 'accounts' : 'clinics';
    const base = '/admin/' + section + '/' + record.id;
    const title = isAccount
        ? record.name
        : record.tencsyt || 'Phòng khám #' + record.id;
    const fields = isAccount
        ? [
              ['Email', record.email],
              ['Số điện thoại', record.so_dien_thoai],
              ['Phòng khám', clinic?.tencsyt],
              ['Vai trò', record.is_admin ? 'Quản trị viên' : 'Người dùng'],
              [
                  'Trạng thái',
                  record.locked_at
                      ? 'Đã khóa'
                      : record.email_verified_at
                        ? 'Hoạt động'
                        : 'Chưa xác minh email',
              ],
          ]
        : [
              ['Địa chỉ', record.diachi],
              ['Email', record.email],
              ['Số điện thoại', record.sodienthoai],
              ['Tài khoản', accountsCount],
              ['Bệnh nhân', patientsCount],
          ];

    return (
        <AdminLayout section={section}>
            <Head title={title ?? 'Chi tiết'} />
            <section className="his-admin-panel his-admin-detail">
                <Link href={'/admin/' + section} className="his-admin-back">
                    ← Về danh sách
                </Link>
                <h2>{title}</h2>
                <dl>
                    {fields.map(([label, value]) => (
                        <div key={label}>
                            <dt>{label}</dt>
                            <dd>{value ?? '—'}</dd>
                        </div>
                    ))}
                </dl>
                {isAccount ? (
                    !record.is_admin && (
                        <div className="his-admin-actions">
                            <Form
                                action={base + '/lock'}
                                method="patch"
                                onBefore={() =>
                                    record.locked_at
                                        ? true
                                        : window.confirm(
                                              'Khóa tài khoản và kết thúc các phiên hiện tại?',
                                          )
                                }
                            >
                                {({ processing }) => (
                                    <>
                                        <input
                                            name="locked"
                                            type="hidden"
                                            value={record.locked_at ? '0' : '1'}
                                        />
                                        <button
                                            type="submit"
                                            className={
                                                record.locked_at
                                                    ? 'his-btn his-btn--primary'
                                                    : 'his-btn his-btn--danger'
                                            }
                                            disabled={processing}
                                        >
                                            {record.locked_at
                                                ? 'Mở khóa tài khoản'
                                                : 'Khóa tài khoản'}
                                        </button>
                                    </>
                                )}
                            </Form>
                            <Dialog
                                open={resetOpen}
                                onOpenChange={setResetOpen}
                            >
                                <DialogTrigger asChild>
                                    <button type="button" className="his-btn">
                                        Đặt lại mật khẩu
                                    </button>
                                </DialogTrigger>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>
                                            Đặt lại mật khẩu
                                        </DialogTitle>
                                        <DialogDescription>
                                            Đặt mật khẩu mới cho {record.name}.
                                            Các phiên đăng nhập hiện tại của tài
                                            khoản sẽ kết thúc.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <Form
                                        action={base + '/reset-password'}
                                        method="post"
                                        className="grid gap-4"
                                        resetOnSuccess
                                        onSuccess={() => setResetOpen(false)}
                                    >
                                        {({ processing, errors }) => (
                                            <>
                                                <div className="grid gap-2">
                                                    <Label htmlFor="admin-new-password">
                                                        Mật khẩu mới
                                                    </Label>
                                                    <PasswordInput
                                                        id="admin-new-password"
                                                        name="password"
                                                        autoComplete="new-password"
                                                        required
                                                        aria-invalid={Boolean(
                                                            errors.password,
                                                        )}
                                                        aria-describedby={
                                                            errors.password
                                                                ? 'admin-password-error'
                                                                : undefined
                                                        }
                                                    />
                                                    <InputError
                                                        id="admin-password-error"
                                                        message={
                                                            errors.password
                                                        }
                                                    />
                                                </div>
                                                <div className="grid gap-2">
                                                    <Label htmlFor="admin-confirm-password">
                                                        Nhập lại mật khẩu mới
                                                    </Label>
                                                    <PasswordInput
                                                        id="admin-confirm-password"
                                                        name="password_confirmation"
                                                        autoComplete="new-password"
                                                        required
                                                    />
                                                </div>
                                                <DialogFooter>
                                                    <DialogClose asChild>
                                                        <button
                                                            type="button"
                                                            className="his-btn"
                                                            disabled={
                                                                processing
                                                            }
                                                        >
                                                            Hủy
                                                        </button>
                                                    </DialogClose>
                                                    <button
                                                        type="submit"
                                                        className="his-btn his-btn--primary"
                                                        disabled={processing}
                                                    >
                                                        {processing
                                                            ? 'Đang cập nhật…'
                                                            : 'Cập nhật mật khẩu'}
                                                    </button>
                                                </DialogFooter>
                                            </>
                                        )}
                                    </Form>
                                </DialogContent>
                            </Dialog>
                        </div>
                    )
                ) : (
                    <div className="his-admin-actions">
                        <EnterClinic id={record.id} />
                        <Link
                            href={'/admin/patients?clinic=' + record.id}
                            className="his-btn"
                        >
                            Danh sách bệnh nhân
                        </Link>
                        <Link
                            href={'/admin/accounts?clinic=' + record.id}
                            className="his-btn"
                        >
                            Danh sách tài khoản
                        </Link>
                    </div>
                )}
            </section>
        </AdminLayout>
    );
}
