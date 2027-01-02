import { useState } from 'react';
import type { MouseEvent } from 'react';
import { Head } from '@inertiajs/react';
import { HisLayout } from '@/layouts/his-layout';
import { DiagnosisChips } from './modules/examination/diagnosis-chips';
import {
    diagnosisText,
    showAmount,
    useExamOrders,
} from './modules/examination/exam-orders';
import type {
    DrugOrder,
    ServiceOrder,
} from './modules/examination/exam-orders';
import type { ExamVisit } from './modules/examination/exam-api';
import { formatBirthDate } from './modules/examination/patient';
import type { ExamPatient } from './modules/examination/patient';
import { SourceVisitSummary } from './modules/examination/source/visit-summary';
import { SummaryClinical } from './modules/examination/source/summary-clinical';
import { SummaryFees } from './modules/examination/source/summary-fees';
import { SummaryMedication } from './modules/examination/source/summary-medication';
import '../../../css/his-examination.css';

export default function ExamHistoryDetail({
    patient,
    visit,
}: {
    patient: Pick<ExamPatient, 'id' | 'code' | 'name' | 'birthDate'>;
    visit: ExamVisit;
}) {
    const [tab, setTab] = useState('kham-tong-hop');
    const [collapsed, setCollapsed] = useState([
        'kq-mat',
        'kq-rhm',
        'kq-tmh',
        'kq-thai',
        'kq-ravien',
    ]);
    const { data, error, reload } = useExamOrders(visit.id);
    const services =
        data?.orders.filter(
            (order): order is ServiceOrder => order.type === 'dich_vu',
        ) ?? [];
    const drugs =
        data?.orders.filter(
            (order): order is DrugOrder => order.type === 'thuoc',
        ) ?? [];

    function handleSummaryClick(event: MouseEvent<HTMLDivElement>) {
        if (!(event.target instanceof Element)) return;
        const control = event.target.closest<HTMLElement>(
            '[data-kq-subtab], [data-collapse-target]',
        );
        if (!control || !event.currentTarget.contains(control)) return;
        if (control.dataset.kqSubtab) setTab(control.dataset.kqSubtab);
        const target = control.dataset.collapseTarget;
        if (target)
            setCollapsed((current) =>
                current.includes(target)
                    ? current.filter((id) => id !== target)
                    : [...current, target],
            );
    }

    return (
        <HisLayout section="kham-benh">
            <Head title="Kết quả khám tổng hợp" />
            <div className="his-exam-source" onClick={handleSummaryClick}>
                <header className="patient-banner">
                    <div className="patient-banner__left">
                        <span className="patient-banner__info">
                            Mã BN <strong>{patient.code}</strong>
                        </span>
                        <span className="patient-banner__info">
                            Mã BA{' '}
                            <strong>{visit.medicalRecordCode ?? '—'}</strong>
                        </span>
                        <strong className="patient-banner__name">
                            {patient.name}
                        </strong>
                        <span className="patient-banner__info">
                            {formatBirthDate(patient.birthDate)}
                        </span>
                        <span
                            className={`patient-tag patient-tag--${visit.statusId}`}
                        >
                            {data?.exam.statusName ?? visit.statusName}
                        </span>
                    </div>
                    <span className="patient-banner__cost">
                        Tổng chi phí <strong>{showAmount(data?.total)}</strong>
                        {data?.totalIncomplete && ' (tạm tính)'}
                    </span>
                </header>
                {error ? (
                    <div className="his-exam-status" role="alert">
                        <p>{error}</p>
                        <button
                            type="button"
                            className="his-btn"
                            onClick={reload}
                        >
                            Thử lại
                        </button>
                    </div>
                ) : !data ? (
                    <p className="his-exam-status" role="status">
                        Đang tải kết quả khám…
                    </p>
                ) : (
                    <SourceVisitSummary
                        subTab={tab}
                        serviceCount={
                            services.reduce(
                                (sum, order) => sum + order.rows.length,
                                0,
                            ) + (visit.examFee ? 1 : 0)
                        }
                        drugCount={drugs.length}
                        body={
                            tab === 'cong-kham' ? (
                                <SummaryFees
                                    orders={services}
                                    visit={data.exam}
                                    doctor={data.doctor}
                                />
                            ) : tab === 'thuoc' ? (
                                <SummaryMedication
                                    orders={drugs}
                                    visitId={visit.id}
                                />
                            ) : (
                                <SummaryClinical
                                    collapsed={collapsed}
                                    data={data}
                                    readOnlyDiagnoses={
                                        <DiagnosisChips
                                            items={data.secondary.map(
                                                diagnosisText,
                                            )}
                                        />
                                    }
                                />
                            )
                        }
                    />
                )}
            </div>
        </HisLayout>
    );
}
