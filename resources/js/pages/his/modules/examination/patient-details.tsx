import { useState } from 'react';
import type { FormEvent } from 'react';
import { Spinner } from '@/components/ui/spinner';
import { patientAge, vietnamToday } from './patient';
import type { ExamPatient } from './patient';
import type { ExamFee, ExamVisit } from './exam-api';
import { showAmount } from './exam-orders';

const optionalFields = [
    ['address', 'Địa chỉ', 'text'],
    ['guardian', 'Họ tên người nhà', 'text'],
    ['phone', 'SĐT bệnh nhân', 'tel'],
    ['guardianPhone', 'SĐT người nhà', 'tel'],
] as const;

export function PatientDetails({
    patient,
    visit,
    examFees,
    onSave,
    onNew,
    onNewVisit,
    busy,
    readOnly,
}: {
    patient: ExamPatient;
    visit?: ExamVisit;
    examFees?: ExamFee[];
    onSave: (patient: ExamPatient, congKhamId: number | null) => void;
    onNew: () => void;
    onNewVisit?: () => void;
    busy: boolean;
    readOnly: boolean;
}) {
    const [birthDate, setBirthDate] = useState(patient.birthDate);
    const [selectedFee, setSelectedFee] = useState<string>();
    const savedFee = visit?.examFee;
    const feeOptions = savedFee
        ? [savedFee, ...(examFees ?? []).filter(({ id }) => id !== savedFee.id)]
        : (examFees ?? []);
    const feeValue =
        selectedFee ??
        (savedFee
            ? String(savedFee.id)
            : !visit && feeOptions.length
              ? String(feeOptions[0].id)
              : '');
    const today = vietnamToday();
    const age = patientAge(birthDate, today);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const read = (field: string) => {
            const value = data.get(field);
            return typeof value === 'string' ? value.trim() : '';
        };
        const nameInput = event.currentTarget.elements.namedItem('name');
        if (!read('name') && nameInput instanceof HTMLInputElement) {
            nameInput.setCustomValidity('Vui lòng nhập tên bệnh nhân.');
            nameInput.reportValidity();
            return;
        }
        onSave(
            {
                ...patient,
                name: read('name'),
                birthDate: read('birthDate'),
                gender: read('gender'),
                address: read('address'),
                guardian: read('guardian'),
                phone: read('phone'),
                guardianPhone: read('guardianPhone'),
            },
            feeValue ? Number(feeValue) : null,
        );
    }

    return (
        <section className="kb-card" aria-label="Thông tin bệnh nhân">
            <div className="his-section-bar">
                <h2 className="his-section-bar__title">THÔNG TIN BỆNH NHÂN</h2>
            </div>
            <form className="kb-panel-body" onSubmit={submit}>
                <div className="his-patient-fields">
                    <label className="his-field">
                        Mã bệnh nhân
                        <input
                            className="his-input"
                            value={patient.code}
                            placeholder="Tự sinh khi lưu"
                            disabled
                            readOnly
                        />
                    </label>
                    <label className="his-field">
                        Mã BA
                        <input
                            className="his-input"
                            value={visit?.medicalRecordCode ?? ''}
                            placeholder="Tự sinh khi tạo lượt khám"
                            readOnly
                            disabled
                        />
                    </label>
                    <label className="his-field">
                        Tên bệnh nhân *
                        <input
                            className="his-input"
                            name="name"
                            defaultValue={patient.name}
                            maxLength={150}
                            required
                            readOnly={readOnly}
                            onInput={(event) =>
                                event.currentTarget.setCustomValidity('')
                            }
                        />
                    </label>
                    <label className="his-field">
                        Ngày tháng năm sinh *
                        <input
                            className="his-input"
                            name="birthDate"
                            type="date"
                            value={birthDate}
                            min="0001-01-01"
                            max={today}
                            required
                            readOnly={readOnly}
                            onChange={(event) =>
                                setBirthDate(event.target.value)
                            }
                        />
                    </label>
                    <label className="his-field">
                        Tuổi
                        <input
                            className="his-input"
                            value={age ?? ''}
                            placeholder="Tự tính theo ngày sinh"
                            readOnly
                            disabled
                        />
                    </label>
                    <label className="his-field">
                        Giới tính *
                        <select
                            className="his-select"
                            name="gender"
                            defaultValue={patient.gender}
                            required
                            disabled={readOnly}
                        >
                            <option value="">Chọn giới tính</option>
                            <option>Nam</option>
                            <option>Nữ</option>
                            <option>Khác</option>
                        </select>
                    </label>
                    <label className="his-field">
                        Công khám
                        <select
                            className="his-select"
                            name="congKhamId"
                            value={feeValue}
                            disabled={readOnly || busy || !feeOptions.length}
                            onChange={(event) =>
                                setSelectedFee(event.target.value)
                            }
                        >
                            <option value="" disabled>
                                {!examFees
                                    ? 'Đang tải công khám…'
                                    : feeOptions.length
                                      ? 'Chọn công khám'
                                      : 'Chưa cấu hình công khám'}
                            </option>
                            {feeOptions.map((fee) => (
                                <option key={fee.id} value={fee.id}>
                                    {fee.tendichvu} · {showAmount(fee.gia)}
                                </option>
                            ))}
                        </select>
                    </label>
                    {optionalFields.map(([key, label, type]) => (
                        <label className="his-field" key={key}>
                            {label}
                            <input
                                className="his-input"
                                name={key}
                                type={type}
                                defaultValue={patient[key]}
                                readOnly={readOnly}
                                maxLength={
                                    type === 'tel'
                                        ? 20
                                        : key === 'guardian'
                                          ? 150
                                          : 255
                                }
                            />
                        </label>
                    ))}
                </div>
                <div className="his-form-actions">
                    <button
                        type="submit"
                        className="his-btn his-btn--primary"
                        disabled={busy || readOnly}
                        aria-busy={busy}
                    >
                        {busy && <Spinner aria-hidden="true" />}
                        {busy ? 'Đang lưu…' : 'Lưu hồ sơ'}
                    </button>
                    <button
                        type="button"
                        className="his-btn his-btn--dashed"
                        onClick={onNew}
                        disabled={busy}
                    >
                        Nhập bệnh nhân mới
                    </button>
                    {onNewVisit && (
                        <button
                            type="button"
                            className="his-btn his-btn--dashed"
                            onClick={onNewVisit}
                            disabled={busy}
                        >
                            Tạo lượt khám mới
                        </button>
                    )}
                </div>
            </form>
        </section>
    );
}
