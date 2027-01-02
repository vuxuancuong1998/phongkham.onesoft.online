import { Form, Link, usePage } from '@inertiajs/react';
import { LogOut, ShieldCheck, User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { HisSidebar } from '@/components/his/sidebar';
import { Spinner } from '@/components/ui/spinner';
import type { HisSection } from '@/pages/his/sections';
import type { Auth } from '@/types/auth';

export function HisHeader({
    name,
    active,
}: {
    name: string;
    active?: HisSection;
}) {
    const [mobileOpen, setMobileOpen] = useState(false);
    const headerRef = useRef<HTMLElement>(null);
    const { auth, adminClinic } = usePage<{
        auth: Auth;
        adminClinic?: { id: number; tencsyt: string | null } | null;
    }>().props;

    useEffect(() => {
        setMobileOpen(false);
    }, [active]);

    useEffect(() => {
        if (!mobileOpen) {
            return;
        }

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setMobileOpen(false);
            }
        };

        const handlePointerDown = (event: MouseEvent) => {
            if (
                headerRef.current &&
                !headerRef.current.contains(event.target as Node)
            ) {
                setMobileOpen(false);
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        document.addEventListener('mousedown', handlePointerDown);

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('mousedown', handlePointerDown);
        };
    }, [mobileOpen]);

    return (
        <>
            <header
                ref={headerRef}
                className={
                    mobileOpen ? 'his-account is-mobile-open' : 'his-account'
                }
            >
                <HisSidebar
                    active={active}
                    mobileOpen={mobileOpen}
                    onMobileOpenChange={setMobileOpen}
                />
                <div className="his-account-actions">
                    {auth.user.is_admin && (
                        <Link
                            href="/admin"
                            className="his-account-user"
                            aria-label="Quản trị CareOne"
                            title="Quản trị CareOne"
                        >
                            <ShieldCheck size={16} aria-hidden="true" />
                            <span>Quản trị</span>
                        </Link>
                    )}
                    <Link
                        href="/settings/profile"
                        className="his-account-user"
                        aria-current={active === undefined ? 'true' : undefined}
                        onClick={() => setMobileOpen(false)}
                    >
                        <User size={16} aria-hidden="true" />
                        <span>{name}</span>
                    </Link>
                    <Form action="/logout" method="post">
                        {({ processing }) => (
                            <button
                                type="submit"
                                disabled={processing}
                                aria-busy={processing}
                                className="his-logout-btn"
                            >
                                {processing ? (
                                    <Spinner aria-hidden="true" />
                                ) : (
                                    <LogOut size={16} aria-hidden="true" />
                                )}
                                <span>
                                    {processing
                                        ? 'Đang đăng xuất…'
                                        : 'Đăng xuất'}
                                </span>
                            </button>
                        )}
                    </Form>
                </div>
            </header>
            {adminClinic && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200 bg-sky-50 px-4 py-2 text-sm text-sky-950">
                    <span className="min-w-0 break-words">
                        Đang truy cập{' '}
                        <strong>
                            {adminClinic.tencsyt ||
                                'Phòng khám #' + adminClinic.id}
                        </strong>
                    </span>
                    <Form action="/admin/clinic-context" method="delete">
                        {({ processing }) => (
                            <button
                                type="submit"
                                disabled={processing}
                                className="his-btn"
                            >
                                Thoát phòng khám
                            </button>
                        )}
                    </Form>
                </div>
            )}
            {mobileOpen && (
                <div
                    className="his-mobile-backdrop"
                    aria-hidden="true"
                    onClick={() => setMobileOpen(false)}
                />
            )}
        </>
    );
}
