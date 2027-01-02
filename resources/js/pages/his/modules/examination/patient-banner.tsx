import type { ExamVisit } from './exam-api';
import { showAmount } from './exam-orders';
import type { OrderContext } from './exam-orders';
import { formatBirthDate, patientAge } from './patient';
import type { ExamPatient } from './patient';
import { PatientHistory } from './patient-history';

export function PatientBanner({
    patient,
    visit,
    total,
    totalIncomplete,
    costs,
}: {
    patient: ExamPatient;
    visit?: ExamVisit;
    total?: string | null;
    totalIncomplete?: boolean;
    costs?: OrderContext['costs'];
}) {
    const age = patientAge(patient.birthDate);

    return (
        <div className="patient-banner">
            <div className="patient-banner__left">
                <span className="patient-banner__info">
                    Mã BN <strong>{patient.code || '—'}</strong>
                </span>
                <span className="patient-banner__info">
                    Mã BA <strong>{visit?.medicalRecordCode ?? '—'}</strong>
                </span>
                <span className="patient-banner__name">
                    {patient.name || 'Hồ sơ bệnh nhân mới'}
                </span>
                <span className="patient-banner__info">
                    {formatBirthDate(patient.birthDate)}
                    {age !== null && ` (${age} tuổi)`}
                </span>
                <span
                    className={`patient-tag patient-tag--${visit?.statusId ?? 'new'}`}
                >
                    {visit?.statusName ?? 'Chưa tạo lượt khám'}
                </span>
            </div>
            <div className="patient-banner__right">
                <span
                    className="patient-banner__cost"
                    title={
                        costs
                            ? `Công khám ${showAmount(costs.examFee)} · Dịch vụ ${showAmount(costs.services)} · Thuốc, vật tư ${showAmount(costs.drugs)}`
                            : undefined
                    }
                >
                    Tổng chi phí <strong>{showAmount(total)}</strong>
                    {total == null && <span> (chưa có đủ dữ liệu)</span>}
                    {totalIncomplete && (
                        <span> (tạm tính, còn thuốc chưa có giá)</span>
                    )}
                </span>
                <PatientHistory patient={patient} />
            </div>
        </div>
    );
}
