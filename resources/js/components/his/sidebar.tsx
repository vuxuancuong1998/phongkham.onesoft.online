import { Link } from '@inertiajs/react';
import { ChevronDown, Cross, Menu, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { menuItems, sections, sectionUrl } from '@/pages/his/sections';
import type { HisSection } from '@/pages/his/sections';

type HisSidebarProps = {
    active?: HisSection;
    mobileOpen: boolean;
    onMobileOpenChange: (open: boolean) => void;
};

export function HisSidebar({
    active,
    mobileOpen,
    onMobileOpenChange,
}: HisSidebarProps) {
    const [openGroup, setOpenGroup] = useState<string | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setOpenGroup(null);
    }, [active]);

    useEffect(() => {
        const handlePointerDown = (event: MouseEvent) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                setOpenGroup(null);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setOpenGroup(null);
            }
        };

        document.addEventListener('mousedown', handlePointerDown);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('mousedown', handlePointerDown);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, []);

    return (
        <div className="his-sidebar" ref={containerRef}>
            <div className="his-sidebar-bar">
                <Link
                    href="/dashboard"
                    className="his-brand"
                    onClick={() => onMobileOpenChange(false)}
                >
                    <span className="his-brand-icon" aria-hidden="true">
                        <Cross size={18} />
                    </span>
                    <span className="his-brand-text">
                        CareOne
                        <small>Phòng khám</small>
                    </span>
                </Link>

                <button
                    type="button"
                    className="his-nav-toggle"
                    aria-expanded={mobileOpen}
                    aria-controls="his-primary-nav"
                    aria-label={
                        mobileOpen
                            ? 'Đóng menu điều hướng'
                            : 'Mở menu điều hướng'
                    }
                    onClick={() => onMobileOpenChange(!mobileOpen)}
                >
                    {mobileOpen ? (
                        <X size={20} aria-hidden="true" />
                    ) : (
                        <Menu size={20} aria-hidden="true" />
                    )}
                    <span>{mobileOpen ? 'Đóng' : 'Menu'}</span>
                </button>
            </div>

            <nav
                id="his-primary-nav"
                aria-label="Phân hệ HIS"
                className={mobileOpen ? 'his-nav is-open' : 'his-nav'}
            >
                {menuItems.map((item) => {
                    if (item.type === 'link') {
                        return (
                            <Link
                                key={item.section}
                                href={sectionUrl(item.section)}
                                className="his-nav-link"
                                aria-current={
                                    active === item.section ? 'page' : undefined
                                }
                                onClick={() => {
                                    setOpenGroup(null);
                                    onMobileOpenChange(false);
                                }}
                            >
                                {item.title ?? sections[item.section].title}
                            </Link>
                        );
                    }

                    const isGroupActive = item.children.some(
                        (section) => active === section,
                    );
                    const isOpen = openGroup === item.title;

                    return (
                        <div
                            className={
                                isOpen
                                    ? 'his-nav-group is-open'
                                    : 'his-nav-group'
                            }
                            key={item.title}
                        >
                            <button
                                type="button"
                                className="his-nav-trigger"
                                aria-expanded={isOpen}
                                aria-haspopup="true"
                                data-active={isGroupActive ? 'true' : undefined}
                                onClick={() =>
                                    setOpenGroup((prev) =>
                                        prev === item.title ? null : item.title,
                                    )
                                }
                            >
                                <span>{item.title}</span>
                                <ChevronDown
                                    size={16}
                                    className="his-nav-chevron"
                                    aria-hidden="true"
                                />
                            </button>

                            <div
                                className="his-nav-group-items"
                                role="group"
                                aria-label={item.title}
                            >
                                {item.children.map((section) => (
                                    <Link
                                        key={section}
                                        href={sectionUrl(section)}
                                        className="his-nav-sublink"
                                        aria-current={
                                            active === section
                                                ? 'page'
                                                : undefined
                                        }
                                        onClick={() => {
                                            setOpenGroup(null);
                                            onMobileOpenChange(false);
                                        }}
                                    >
                                        {sections[section].title}
                                    </Link>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </nav>
        </div>
    );
}
