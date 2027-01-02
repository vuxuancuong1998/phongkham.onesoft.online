import { useState } from 'react';
import type { ReactNode } from 'react';
import { Spinner } from '@/components/ui/spinner';
import { IcdPicker } from '../icd-picker';
import { VisitDisposition } from './visit-disposition';
import type { ClinicalFields, ExamVisit, IcdEntry } from '../exam-api';

export function ClinicalExam({
    fields,
    readOnly,
    diagnoses,
    collapsed,
    weight,
    onWeightChange,
    primary,
    secondary,
    onPrimary,
    onSecondary,
    visit,
    busy,
    onSave,
    onProcessed,
    onReopen,
    idPrefix = '',
}: {
    fields: ClinicalFields;
    readOnly: boolean;
    diagnoses: ReactNode;
    collapsed: string[];
    weight: string;
    onWeightChange: (weight: string) => void;
    primary?: IcdEntry;
    secondary: IcdEntry[];
    onPrimary: (entry: IcdEntry | undefined) => void;
    onSecondary: (entry: IcdEntry) => void;
    visit?: ExamVisit;
    busy: boolean;
    onSave?: (values: Record<string, FormDataEntryValue>) => void;
    onProcessed?: (exam: ExamVisit) => void;
    onReopen?: () => void;
    idPrefix?: string;
}) {
    const vitalsId = idPrefix + 'kls-sinhton';
    const examId = idPrefix + 'kls-khambenh';
    const [height, setHeight] = useState(() => String(fields.height ?? ''));
    const rawBmi = Number(weight) / (Number(height) / 100) ** 2;
    const bmi = Number.isFinite(rawBmi) && rawBmi > 0 ? rawBmi.toFixed(1) : '';
    const bmiLabel = bmi
        ? rawBmi < 18.5
            ? 'Gầy'
            : rawBmi < 25
              ? 'Bình thường'
              : rawBmi < 30
                ? 'Thừa cân'
                : 'Béo phì'
        : '';

    return (
        <form
            className="kb-card"
            onSubmit={(event) => {
                event.preventDefault();
                if (!readOnly && !busy)
                    onSave?.(
                        Object.fromEntries(new FormData(event.currentTarget)),
                    );
            }}
        >
            <div className="his-section-bar">
                <span className="his-section-bar__title">KHÁM LÂM SÀNG</span>
                <div className="his-section-bar__actions">
                    <button
                        type="submit"
                        className="his-btn his-btn--primary"
                        disabled={!visit || busy || readOnly}
                        aria-busy={busy}
                    >
                        {busy && <Spinner aria-hidden="true" />}
                        {busy ? 'Đang lưu…' : 'Lưu'}
                    </button>
                    {onReopen && (
                        <button
                            type="button"
                            className="his-btn his-btn--primary"
                            disabled={busy}
                            onClick={onReopen}
                        >
                            Mở bệnh án
                        </button>
                    )}
                    {onProcessed ? (
                        <VisitDisposition
                            visitId={visit?.id}
                            disabled={busy || readOnly}
                            onSaved={onProcessed}
                        />
                    ) : (
                        <button
                            type="button"
                            className="his-btn his-btn--primary"
                            disabled
                        >
                            Xử trí
                        </button>
                    )}
                    {/* <button type="button" className="his-btn his-btn--primary" disabled>Lưu và ký số</button>
                    <button type="button" className="his-btn his-btn--primary" disabled>Xem và ký số</button> */}
                    {/* <button type="button" className="his-btn his-btn--primary" disabled={readOnly} data-kb-toast="Đã làm mới dữ liệu Khám lâm sàng">Làm mới (F5)</button> */}
                </div>
            </div>
            <div className="kb-panel-body">
                <div className="kb-grid-2">
                    <div className="kb-field">
                        <label className="kb-field__label">
                            Thời điểm khám
                        </label>
                        <div className="kb-field__control">
                            <input
                                className="his-input"
                                type="text"
                                aria-label="Thời điểm khám"
                                readOnly
                                placeholder="Tự ghi khi lưu hồ sơ"
                                value={
                                    visit
                                        ? new Date(
                                              visit.startedAt,
                                          ).toLocaleString('vi-VN', {
                                              timeZone: 'Asia/Ho_Chi_Minh',
                                          })
                                        : ''
                                }
                            />
                        </div>
                    </div>

                    <div className="kb-field kb-field--top">
                        <label className="kb-field__label">
                            Triệu chứng chính
                        </label>
                        <div className="kb-field__control">
                            <textarea
                                className="his-textarea"
                                name="symptoms"
                                defaultValue={fields.symptoms ?? ''}
                                readOnly={readOnly}
                                maxLength={10000}
                                rows={1}
                            />
                        </div>
                    </div>
                    <div className="kb-field kb-field--top">
                        <label className="kb-field__label">
                            Giai đoạn bệnh
                        </label>
                        <div className="kb-field__control">
                            <textarea
                                className="his-textarea"
                                name="disease_stage"
                                defaultValue={fields.disease_stage ?? ''}
                                readOnly={readOnly}
                                maxLength={10000}
                                rows={1}
                                placeholder=""
                            />
                        </div>
                    </div>
                </div>
                <div className="kb-field kb-field--top">
                    <label className="kb-field__label">Quá trình bệnh lý</label>
                    <div className="kb-field__control">
                        <textarea
                            className="his-textarea"
                            name="illness_history"
                            defaultValue={fields.illness_history ?? ''}
                            readOnly={readOnly}
                            maxLength={10000}
                            rows={2}
                        />
                    </div>
                </div>
                <div className="kb-grid-2">
                    <div className="kb-field kb-field--top">
                        <label className="kb-field__label">
                            Tiền sử bệnh
                            <br />+ Bản thân
                        </label>
                        <div className="kb-field__control">
                            <textarea
                                className="his-textarea"
                                name="personal_history"
                                defaultValue={fields.personal_history ?? ''}
                                readOnly={readOnly}
                                maxLength={10000}
                                rows={2}
                            />
                        </div>
                    </div>
                    <div className="kb-field kb-field--top">
                        <label className="kb-field__label">+ Gia đình</label>
                        <div className="kb-field__control">
                            <textarea
                                className="his-textarea"
                                name="family_history"
                                defaultValue={fields.family_history ?? ''}
                                readOnly={readOnly}
                                maxLength={10000}
                                rows={2}
                            />
                        </div>
                    </div>
                </div>
            </div>
            <button
                aria-expanded={!collapsed.includes(vitalsId)}
                className="his-section-bar his-section-bar--clickable"
                data-collapse-target={vitalsId}
                aria-controls={vitalsId}
                type="button"
            >
                <span className="his-section-bar__title">
                    THÔNG TIN SINH TỒN
                </span>
                <span>▾</span>
            </button>
            <div
                hidden={collapsed.includes(vitalsId)}
                className="kb-panel-body"
                id={vitalsId}
            >
                <div className="kb-grid-5">
                    {/* <div className="kb-field">
                        <label className="kb-field__label kb-field__label--auto">
                            Mạch (lần/phút)
                        </label>
                        <input className="his-input" type="number" name="pulse" defaultValue={fields.pulse ?? ''} readOnly={readOnly} min="0" />
                    </div>
                    <div className="kb-field">
                        <label className="kb-field__label kb-field__label--auto">Nhiệt độ (ºC)</label>
                        <input className="his-input" type="number" name="temperature" defaultValue={fields.temperature ?? ''} readOnly={readOnly} min="0" step="0.1" />
                    </div> */}
                    {/* <div className="kb-field">
                        <label className="kb-field__label kb-field__label--auto">Huyết áp (mmHg)</label>
                        <div className="kb-field__control">
                            <input className="his-input" type="number" name="systolic" defaultValue={fields.systolic ?? ''} readOnly={readOnly} min="0" />
                            <span>/</span>
                            <input className="his-input" type="number" name="diastolic" defaultValue={fields.diastolic ?? ''} readOnly={readOnly} min="0" />
                        </div>
                    </div> */}
                    {/* <div className="kb-field">
                        <label className="kb-field__label kb-field__label--auto">Nhịp thở (lần/ph)</label>
                        <input className="his-input" type="number" name="respiratory_rate" defaultValue={fields.respiratory_rate ?? ''} readOnly={readOnly} min="0" />
                    </div> */}
                    {/* <div className="kb-field">
                        <label className="kb-field__label kb-field__label--auto">SpO2(%)</label>
                        <input className="his-input" type="number" name="spo2" defaultValue={fields.spo2 ?? ''} readOnly={readOnly} min="0" />
                    </div> */}
                </div>
                <div className="kb-grid-5">
                    <div className="kb-field">
                        <label className="kb-field__label kb-field__label--auto">
                            Cân nặng (kg)
                        </label>
                        <input
                            className="his-input"
                            id={idPrefix + 'klsWeight'}
                            name="weight"
                            aria-label="Cân nặng khi khám (kg)"
                            type="number"
                            min="0"
                            step="0.1"
                            value={weight}
                            readOnly={readOnly}
                            onChange={(event) =>
                                onWeightChange(event.target.value)
                            }
                        />
                    </div>
                    <div className="kb-field">
                        <label className="kb-field__label kb-field__label--auto">
                            Chiều cao (cm)
                        </label>
                        <input
                            className="his-input"
                            id={idPrefix + 'klsHeight'}
                            name="height"
                            type="number"
                            step="0.1"
                            value={height}
                            readOnly={readOnly}
                            onChange={(event) => setHeight(event.target.value)}
                        />
                    </div>
                    <div className="kb-field" style={{ gridColumn: 'span 2' }}>
                        <label className="kb-field__label kb-field__label--auto">
                            BMI (kg/m2)
                        </label>
                        <div className="kb-field__control">
                            <input
                                className="his-input"
                                id={idPrefix + 'klsBmi'}
                                type="text"
                                value={bmi}
                                disabled
                                style={{ maxWidth: '110px' }}
                            />
                            <input
                                className="his-input"
                                id={idPrefix + 'klsBmiLabel'}
                                type="text"
                                value={bmiLabel}
                                disabled
                            />
                        </div>
                    </div>
                </div>
            </div>
            <button
                aria-expanded={!collapsed.includes(examId)}
                className="his-section-bar his-section-bar--clickable"
                data-collapse-target={examId}
                aria-controls={examId}
                type="button"
            >
                <span className="his-section-bar__title">KHÁM BỆNH</span>
                <span>▾</span>
            </button>
            <div
                hidden={collapsed.includes(examId)}
                className="kb-panel-body"
                id={examId}
            >
                <div className="kb-grid-2">
                    <div className="kb-field kb-field--top">
                        <label className="kb-field__label">
                            Khám toàn thân
                        </label>
                        <div className="kb-field__control">
                            <textarea
                                className="his-textarea"
                                name="general_exam"
                                defaultValue={fields.general_exam ?? ''}
                                readOnly={readOnly}
                                maxLength={10000}
                                rows={3}
                            />
                        </div>
                    </div>
                    <div className="kb-field kb-field--top">
                        <label className="kb-field__label">Khám bộ phận</label>
                        <div className="kb-field__control">
                            <textarea
                                className="his-textarea"
                                name="system_exam"
                                defaultValue={fields.system_exam ?? ''}
                                readOnly={readOnly}
                                maxLength={10000}
                                rows={3}
                            />
                        </div>
                    </div>
                </div>
                {/* <div className="kb-field">
                    <label className="kb-field__label">
                        Chẩn đoán ban đầu
                    </label>
                    <div className="kb-field__control">
                        <textarea className="his-textarea" name="initial_diagnosis" defaultValue={fields.initial_diagnosis ?? ''} readOnly={readOnly} maxLength={10000} rows={1} />
                    
                    </div>
                </div> */}
                <div className="kb-field">
                    <label className="kb-field__label">Chẩn đoán chính</label>
                    <div className="his-primary-icd-row">
                        <IcdPicker
                            label="Mã ICD chẩn đoán chính"
                            placeholder="Mã ICD"
                            value={primary?.code ?? ''}
                            readOnly={readOnly}
                            excluded={secondary.map(({ id }) => id)}
                            onSelect={onPrimary}
                            onClear={() => onPrimary(undefined)}
                        />
                        <input
                            className="his-input"
                            aria-label="Tên chẩn đoán chính"
                            placeholder="Tên chẩn đoán chính"
                            value={primary?.name ?? ''}
                            readOnly
                        />
                        <input
                            className="his-input"
                            type="text"
                            name="diagnosis_note"
                            defaultValue={fields.diagnosis_note ?? ''}
                            readOnly={readOnly}
                            placeholder="Ghi chú chẩn đoán"
                        />
                        {primary && !readOnly && (
                            <button
                                className="his-btn his-btn--sm"
                                type="button"
                                onClick={() => onPrimary(undefined)}
                            >
                                Bỏ chọn
                            </button>
                        )}
                    </div>
                </div>
                <div className="kb-field">
                    <label className="kb-field__label">
                        Chẩn đoán kèm theo
                    </label>
                    <div
                        className="his-icd-fields"
                        id={idPrefix + 'icdChipsHost'}
                    >
                        {!readOnly && secondary.length < 12 && (
                            <IcdPicker
                                label="Tìm chẩn đoán kèm theo"
                                excluded={secondary
                                    .map(({ id }) => id)
                                    .concat(primary ? [primary.id] : [])}
                                onSelect={onSecondary}
                            />
                        )}
                        {diagnoses}
                    </div>
                </div>
                {/* <div className="kb-field">
                    <label className="kb-field__label">Ghi chú</label>
                    <div className="kb-field__control">
                        <input className="his-input" type="text" name="notes" defaultValue={fields.notes ?? ''} readOnly={readOnly} />
                    </div>
                </div> */}
                <div className="kb-field">
                    <label className="kb-field__label">Kết quả CLS</label>
                    <div className="kb-field__control">
                        <textarea
                            className="his-textarea"
                            name="test_results"
                            defaultValue={fields.test_results ?? ''}
                            readOnly={readOnly}
                            maxLength={10000}
                            rows={1}
                        />
                        {/* <button type="button" className="his-btn his-btn--primary his-btn--sm" disabled={readOnly} data-kb-toast="Chọn kết quả cận lâm sàng">Chọn KQ CLS</button> */}
                    </div>
                </div>
                {/* <div className="kb-field">
                    <label className="kb-field__label">Hướng xử lý</label>
                    <div className="kb-field__control">
                        <textarea className="his-textarea" name="management_plan" defaultValue={fields.management_plan ?? ''} readOnly={readOnly} maxLength={10000} rows={1} />
                        <button type="button" className="his-btn his-btn--primary his-btn--sm" disabled={readOnly} data-kb-toast="Dữ liệu sử dụng thuốc">Dữ liệu SD thuốc</button>
                    </div>
                </div> */}
            </div>
            {/* <div className="template-save-bar">
                <label style={{"fontSize": "12.5px"}}>Tên mẫu</label>
                <input className="his-input" type="text" placeholder="Nhập thông tin" readOnly={readOnly} style={{"maxWidth": "260px"}} />
                <button type="button" className="his-btn his-btn--primary his-btn--sm" disabled={readOnly} data-kb-toast="Đã lưu mẫu khám lâm sàng">Lưu mẫu</button>
            </div> */}
        </form>
    );
}
