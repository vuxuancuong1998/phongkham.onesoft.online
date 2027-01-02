import type { ReactNode } from 'react';
import type { OrderContext } from '../exam-orders';
import { ClinicalExam } from './clinical-exam';

const ignoreChange = () => {};

export function SummaryClinical({
    collapsed,
    readOnlyDiagnoses,
    data,
}: {
    collapsed: string[];
    readOnlyDiagnoses: ReactNode;
    data?: OrderContext;
}) {
    const fields = data?.fields ?? {};
    const visit = data?.exam;

    return (
        <>
            <ClinicalExam
                key={JSON.stringify([visit?.id, fields])}
                idPrefix="summary-"
                fields={fields}
                readOnly
                diagnoses={readOnlyDiagnoses}
                collapsed={collapsed}
                weight={String(fields.weight ?? '')}
                onWeightChange={ignoreChange}
                primary={data?.primary ?? undefined}
                secondary={data?.secondary ?? []}
                onPrimary={ignoreChange}
                onSecondary={ignoreChange}
                visit={visit}
                busy={false}
            />
            {visit?.disposition && (
                <section className="kb-panel-body" aria-label="Xử trí đã lưu">
                    <p>
                        <strong>Xử trí:</strong> {visit.disposition}
                    </p>
                    {visit.appointmentDate && (
                        <p>
                            Ngày hẹn khám:{' '}
                            {visit.appointmentDate
                                .split('-')
                                .reverse()
                                .join('/')}
                        </p>
                    )}
                    {visit.appointmentNotes && (
                        <p className="whitespace-pre-wrap">
                            Lời dặn: {visit.appointmentNotes}
                        </p>
                    )}
                </section>
            )}
        </>
    );
}
