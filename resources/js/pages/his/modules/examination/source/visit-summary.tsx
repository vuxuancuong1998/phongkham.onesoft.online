import type { ReactNode } from 'react';

export function SourceVisitSummary({
    subTab,
    body,
    serviceCount,
    drugCount,
}: {
    subTab: string;
    body: ReactNode;
    serviceCount: number;
    drugCount: number;
}) {
    return (
        <div className="kb-card">
            <div className="his-section-bar">
                <span className="his-section-bar__title">
                    KẾT QUẢ KHÁM TỔNG HỢP
                </span>
                <button
                    type="button"
                    className="his-btn his-btn--dashed"
                    disabled
                >
                    TEST
                </button>
            </div>
            <div className="inner-tabs">
                <div className="inner-tabs__list">
                    <button
                        type="button"
                        className={
                            subTab === 'kham-tong-hop'
                                ? 'inner-tab is-active'
                                : 'inner-tab'
                        }
                        aria-pressed={subTab === 'kham-tong-hop'}
                        data-kq-subtab="kham-tong-hop"
                    >
                        Khám tổng hợp
                    </button>
                    <button
                        type="button"
                        className={
                            subTab === 'cong-kham'
                                ? 'inner-tab is-active'
                                : 'inner-tab'
                        }
                        aria-pressed={subTab === 'cong-kham'}
                        data-kq-subtab="cong-kham"
                    >
                        Công khám / Dịch vụ [{serviceCount}]
                    </button>
                    <button
                        type="button"
                        className={
                            subTab === 'thuoc'
                                ? 'inner-tab is-active'
                                : 'inner-tab'
                        }
                        aria-pressed={subTab === 'thuoc'}
                        data-kq-subtab="thuoc"
                    >
                        Thuốc [{drugCount}]
                    </button>
                </div>
            </div>
            {body}
        </div>
    );
}
