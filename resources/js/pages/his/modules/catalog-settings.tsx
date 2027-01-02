import { Link, usePage } from '@inertiajs/react';
import { GroupCatalog } from './catalog/groups';
import { ServiceCatalog } from './catalog/services';
import { catalogUrl } from './catalog/types';
import type { CatalogPage, GroupRow, ServiceRow } from './catalog/types';

type CatalogProps =
    | { catalogTab: 'nhom'; catalogRows: CatalogPage<GroupRow> }
    | {
          catalogTab: 'dich-vu';
          catalogRows: CatalogPage<ServiceRow>;
          groupOptions: GroupRow[];
      };

export function CatalogSettings() {
    const props = usePage<CatalogProps>().props;
    const groupsSelected = props.catalogTab === 'nhom';

    return (
        <div className="his-module-stack">
            <nav className="his-workflow-nav" aria-label="Loại danh mục">
                <Link
                    className={`his-catalog-tab${groupsSelected ? ' his-catalog-tab-active' : ''}`}
                    href={`${catalogUrl}?loai=nhom`}
                    aria-current={groupsSelected ? 'page' : undefined}
                >
                    Nhóm dịch vụ
                </Link>
                <Link
                    className={`his-catalog-tab${groupsSelected ? '' : ' his-catalog-tab-active'}`}
                    href={`${catalogUrl}?loai=dich-vu`}
                    aria-current={groupsSelected ? undefined : 'page'}
                >
                    Dịch vụ
                </Link>
            </nav>
            {props.catalogTab === 'nhom' ? (
                <GroupCatalog page={props.catalogRows} />
            ) : (
                <ServiceCatalog
                    page={props.catalogRows}
                    groups={props.groupOptions}
                />
            )}
        </div>
    );
}
