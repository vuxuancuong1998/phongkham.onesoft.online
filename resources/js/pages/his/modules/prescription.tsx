import { DraftForm } from '@/components/his/draft-form';
import type { DraftField } from '@/components/his/draft-form';
import { RecordBrowser } from '@/components/his/record-browser';
import type { HisRecord } from '@/components/his/record-browser';
import { sections } from '../sections';

const records: HisRecord[] = [
    {
        id: 'DT-M01',
        cells: ['DT-M01', 'LK-M01', 'Bác sĩ mẫu A', '01/01/2027', 'Nháp'],
        details: [
            ['Lượt khám', 'LK-M01'],
            ['Dòng thuốc', 'Thuốc mẫu A'],
            ['Trạng thái cấp', 'Chưa cấp'],
        ],
    },
    {
        id: 'DT-M02',
        cells: ['DT-M02', 'LK-M02', 'Bác sĩ mẫu B', '01/01/2027', 'Chờ cấp'],
        details: [
            ['Lượt khám', 'LK-M02'],
            ['Dòng thuốc', 'Thuốc mẫu B'],
            ['Trạng thái cấp', 'Chờ dược sĩ'],
        ],
    },
];

const fields: DraftField[] = [
    { name: 'encounter', label: 'Mã lượt khám mẫu', required: true },
    {
        name: 'drug',
        label: 'Thuốc mẫu',
        options: ['Thuốc mẫu A', 'Thuốc mẫu B'],
        required: true,
    },
    { name: 'dose', label: 'Liều mỗi lần', required: true },
    { name: 'route', label: 'Đường dùng', required: true },
    { name: 'frequency', label: 'Tần suất', required: true },
    { name: 'days', label: 'Số ngày', type: 'number', min: 1, required: true },
    {
        name: 'quantity',
        label: 'Số lượng',
        type: 'number',
        min: 1,
        required: true,
    },
    { name: 'instructions', label: 'Hướng dẫn', type: 'textarea' },
];

export function Prescription() {
    return (
        <div className="his-module-stack">
            <RecordBrowser
                title="Đơn theo lượt khám"
                columns={sections['ke-don'].columns}
                records={records}
            />
            <DraftForm title="Chi tiết dòng kê đơn" fields={fields} />
        </div>
    );
}
