import { DraftForm } from '@/components/his/draft-form';
import type { DraftField } from '@/components/his/draft-form';
import { RecordBrowser } from '@/components/his/record-browser';
import type { HisRecord } from '@/components/his/record-browser';
import { WorkflowPanels } from '@/components/his/workflow-panels';
import { sections } from '../sections';

const records: HisRecord[] = [
    {
        id: 'NK-M01',
        cells: [
            'ton-kho-mau.csv',
            'Kho chính',
            'Nhân viên mẫu A',
            '01/01/2027',
            'Đã đối soát mẫu',
        ],
        details: [
            ['Mã lần nhập', 'NK-M01'],
            ['Dòng hợp lệ', '12'],
            ['Dòng cần kiểm tra', '1'],
            ['Chế độ', 'Đối soát trước khi nhập'],
        ],
    },
];

const fields: DraftField[] = [
    {
        name: 'warehouse',
        label: 'Kho',
        options: ['Kho chính', 'Kho cấp phát'],
        required: true,
    },
    {
        name: 'file',
        label: 'Tệp mẫu CSV hoặc Excel',
        type: 'file',
        accept: '.csv,.xlsx',
        required: true,
    },
];

export function StockImport() {
    return (
        <WorkflowPanels
            label="Thao tác nhập tồn"
            panels={[
                {
                    id: 'upload',
                    label: 'Chọn tệp nhập',
                    content: (
                        <DraftForm
                            title="Chọn tệp đối soát"
                            fields={fields}
                            action="Xem thông tin tệp"
                        />
                    ),
                },
                {
                    id: 'history',
                    label: 'Lịch sử nhập',
                    content: (
                        <RecordBrowser
                            title="Lịch sử nhập mẫu"
                            columns={sections['import-ton-kho'].columns}
                            records={records}
                        />
                    ),
                },
            ]}
        />
    );
}
