import { Form, Link, usePage } from '@inertiajs/react';
import { Building2, ShieldCheck, UsersRound } from 'lucide-react';
import type { PropsWithChildren } from 'react';
import { HisFooter } from '@/components/his/footer';
import { HisHeader } from '@/components/his/header';
import type { Auth } from '@/types/auth';
import '../../../css/his-admin.css';

export const adminSections = {
    accounts: { title: 'Tài khoản', icon: ShieldCheck },
    clinics: { title: 'Phòng khám', icon: Building2 },
    patients: { title: 'Bệnh nhân', icon: UsersRound },
};

export type AdminSection = keyof typeof adminSections;

export function AdminLayout({
    section,
    children,
}: PropsWithChildren<{ section: AdminSection }>) {
    const { auth } = usePage<{ auth: Auth }>().props;

    return (
        <div className="his-shell his-admin">
            <div className="his-main">
                <HisHeader name={auth.user.name} />
                <main className="his-admin-content">
                    <h1>Quản trị CareOne</h1>
                    <nav
                        className="his-admin-nav"
                        aria-label="Phân hệ quản trị"
                    >
                        {Object.entries(adminSections).map(
                            ([key, { title, icon: Icon }]) => (
                                <Link
                                    key={key}
                                    href={'/admin/' + key}
                                    aria-current={
                                        key === section ? 'page' : undefined
                                    }
                                >
                                    <Icon size={18} aria-hidden="true" />{' '}
                                    {title}
                                </Link>
                            ),
                        )}
                    </nav>
                    {children}
                </main>
                <HisFooter />
            </div>
        </div>
    );
}

export function EnterClinic({ id }: { id: number }) {
    return (
        <Form action={'/admin/clinics/' + id + '/enter'} method="post">
            {({ processing }) => (
                <button
                    type="submit"
                    className="his-btn his-btn--primary"
                    disabled={processing}
                >
                    {processing ? 'Đang mở…' : 'Truy cập phòng khám'}
                </button>
            )}
        </Form>
    );
}
