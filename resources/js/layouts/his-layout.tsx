import { Head, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { HisFooter } from '@/components/his/footer';
import { HisHeader } from '@/components/his/header';
import { sections } from '@/pages/his/sections';
import type { HisSection } from '@/pages/his/sections';
import type { Auth } from '@/types/auth';

export function HisLayout({
    section,
    children,
}: {
    section: HisSection;
    children: ReactNode;
}) {
    const { auth, adminClinic } = usePage<{
        auth: Auth;
        adminClinic?: { id: number } | null;
    }>().props;
    const { title } = sections[section];

    return (
        <div className="his-shell" data-admin-clinic={adminClinic?.id}>
            <Head title={title} />
            <div className="his-main">
                <HisHeader name={auth.user.name} active={section} />
                <main
                    className={
                        section === 'kham-benh' ||
                        section === 'thanh-toan' ||
                        section === 'lien-thong-don-thuoc'
                            ? 'his-content his-content-examination'
                            : section === 'danh-muc-thuoc' ||
                                section === 'nhap-kho' ||
                                section === 'ton-kho' ||
                                section === 'cau-hinh-danh-muc' ||
                                section === 'danh-muc-dich-vu' ||
                                section === 'cau-hinh-tham-so' ||
                                section === 'don-ban-hang'
                              ? 'his-content his-content-wide'
                              : 'his-content'
                    }
                >
                    {children}
                </main>
                <HisFooter />
            </div>
        </div>
    );
}
