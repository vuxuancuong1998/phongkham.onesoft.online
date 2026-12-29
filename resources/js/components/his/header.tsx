import { Form, Link } from '@inertiajs/react';
import { LogOut, User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { HisSidebar } from '@/components/his/sidebar';
import { Spinner } from '@/components/ui/spinner';
import type { HisSection } from '@/pages/his/sections';

export function HisHeader({ name, active }: { name: string; active?: HisSection }) {
    const [mobileOpen, setMobileOpen] = useState(false);
    const headerRef = useRef<HTMLElement>(null);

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
            if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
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
                className={mobileOpen ? 'his-account is-mobile-open' : 'his-account'}
            >
                <HisSidebar
                    active={active}
                    mobileOpen={mobileOpen}
                    onMobileOpenChange={setMobileOpen}
                />
                <div className="his-account-actions">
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
                            <button type="submit" disabled={processing} aria-busy={processing} className="his-logout-btn">
                                {processing ? <Spinner aria-hidden="true" /> : <LogOut size={16} aria-hidden="true" />}
                                <span>{processing ? 'Đang đăng xuất…' : 'Đăng xuất'}</span>
                            </button>
                        )}
                    </Form>
                </div>
            </header>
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
