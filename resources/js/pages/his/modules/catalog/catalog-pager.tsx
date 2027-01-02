import { Link } from '@inertiajs/react';
import type { CatalogPage } from './types';

export function CatalogPager({ page }: { page: CatalogPage<unknown> }) {
    if (!page.total) return null;

    return (
        <nav className="his-form-actions" aria-label="Phân trang danh mục">
            {page.prev_page_url && (
                <Link className="his-source" href={page.prev_page_url}>
                    Trang trước
                </Link>
            )}
            <span>
                Trang {page.current_page}/{page.last_page} · {page.total} mục
            </span>
            {page.next_page_url && (
                <Link className="his-source" href={page.next_page_url}>
                    Trang sau
                </Link>
            )}
        </nav>
    );
}
