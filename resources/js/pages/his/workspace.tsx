import { NationalPrescription } from './modules/national-prescription';
import { HisLayout } from '@/layouts/his-layout';
import { Billing } from './modules/billing';
import { CatalogSettings } from './modules/catalog-settings';
import { DrugCatalog } from './modules/drug-catalog';
import { Examination } from './modules/examination';
import { Overview } from './modules/overview';
import { ParameterConfig } from './modules/parameter-config';
import { Prescription } from './modules/prescription';
import { Receipt } from './modules/receipt';
import { Sales } from './modules/sales';
import { Stock } from './modules/stock';
import { StockImport } from './modules/stock-import';
import type { HisSection } from './sections';

const moduleViews = {
    overview: Overview,
    'kham-benh': Examination,
    'ke-don': Prescription,
    'ton-kho': Stock,
    'nhap-kho': Receipt,
    'don-ban-hang': Sales,
    'import-ton-kho': StockImport,
    'danh-muc-thuoc': DrugCatalog,
    'cau-hinh-danh-muc': CatalogSettings,
    'danh-muc-dich-vu': CatalogSettings,
    'cau-hinh-tham-so': ParameterConfig,
    'thanh-toan': Billing,
    'lien-thong-don-thuoc': NationalPrescription,
};

export default function Workspace({ section }: { section: HisSection }) {
    const ModuleView = moduleViews[section];

    return (
        <HisLayout section={section}>
            {section !== 'overview' &&
                section !== 'kham-benh' &&
                section !== 'cau-hinh-danh-muc' &&
                section !== 'danh-muc-dich-vu' &&
                section !== 'danh-muc-thuoc' &&
                section !== 'nhap-kho' &&
                section !== 'ton-kho' &&
                section !== 'thanh-toan' &&
                section !== 'lien-thong-don-thuoc' &&
                section !== 'cau-hinh-tham-so' &&
                section !== 'don-ban-hang' && (
                    <p className="his-demo-note">
                        Chế độ xem thử · Dữ liệu minh họa
                    </p>
                )}
            <ModuleView />
        </HisLayout>
    );
}
