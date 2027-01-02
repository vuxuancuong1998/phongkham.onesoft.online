import type { ReactNode } from 'react';

const tabs = [
    ['danh-sach-benh-nhan', 'Danh sách bệnh nhân'],
    ['kham-lamsan', 'Khám lâm sàng'],
    ['chidinh-thuoc-vt', 'Chỉ định thuốc, vật tư'],
    ['chidinh-dv', 'Chỉ định dịch vụ'],

    ['ket-qua', 'Kết quả khám tổng hợp'],
] as const;

export type ExamTab = (typeof tabs)[number][0];

export function getExamTab(value: string | null): ExamTab {
    return tabs.find(([key]) => key === value)?.[0] ?? 'kham-lamsan';
}

export function ExamTabbar({
    active,
    onSelect,
    onPayment,
    children,
}: {
    active: ExamTab | 'thanh-toan';
    onSelect: (tab: ExamTab) => void;
    onPayment?: () => void;
    children?: ReactNode;
}) {
    return (
        <div className="ws-tabbar">
            <div
                className="his-exam-tabs"
                role="group"
                aria-label="Chức năng khám bệnh"
            >
                {tabs.map(([tab, label]) => (
                    <button
                        key={tab}
                        type="button"
                        className={
                            active === tab ? 'ws-tab is-active' : 'ws-tab'
                        }
                        aria-pressed={active === tab}
                        onClick={() => onSelect(tab)}
                    >
                        {label}
                    </button>
                ))}
                <button
                    type="button"
                    className={
                        active === 'thanh-toan' ? 'ws-tab is-active' : 'ws-tab'
                    }
                    aria-pressed={active === 'thanh-toan'}
                    disabled={active !== 'thanh-toan' && !onPayment}
                    onClick={onPayment}
                >
                    Thanh toán
                </button>
            </div>
            {children && <div className="his-exam-tab-actions">{children}</div>}
        </div>
    );
}
