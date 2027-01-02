import { Link, usePage } from '@inertiajs/react';
import { ArrowLeft, Palette, ShieldCheck, UserRound } from 'lucide-react';
import type { PropsWithChildren } from 'react';
import { HisFooter } from '@/components/his/footer';
import { HisHeader } from '@/components/his/header';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { edit as editAppearance } from '@/routes/appearance';
import { edit as editProfile } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import type { Auth } from '@/types';
import '../../../css/his-settings.css';

const settingsLinks = [
    { title: 'Hồ sơ', href: editProfile(), icon: UserRound },
    { title: 'Bảo mật', href: editSecurity(), icon: ShieldCheck },
    { title: 'Giao diện', href: editAppearance(), icon: Palette },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const { isCurrentOrParentUrl } = useCurrentUrl();

    return (
        <div className="his-shell his-settings">
            <div className="his-main">
                <HisHeader name={auth.user.name} />
                <main className="his-settings-content">
                    <Link href="/dashboard" className="his-settings-back">
                        <ArrowLeft size={16} aria-hidden="true" /> Tổng quan
                    </Link>
                    <h1>Cài đặt tài khoản</h1>
                    <div className="his-settings-layout">
                        <nav
                            className="his-settings-nav"
                            aria-label="Cài đặt tài khoản"
                        >
                            {settingsLinks.map(
                                ({ title, href, icon: Icon }) => (
                                    <Link
                                        key={title}
                                        href={href}
                                        aria-current={
                                            isCurrentOrParentUrl(href)
                                                ? 'page'
                                                : undefined
                                        }
                                    >
                                        <Icon size={18} aria-hidden="true" />{' '}
                                        {title}
                                    </Link>
                                ),
                            )}
                        </nav>
                        <div className="his-settings-panels">{children}</div>
                    </div>
                </main>
                <HisFooter />
            </div>
        </div>
    );
}
