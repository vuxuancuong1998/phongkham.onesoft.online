import { useEffect, useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { examDateFormat, examRequest } from './exam-api';
import { formatBirthDate, vietnamToday } from './patient';
import type { ExamPatient } from './patient';

type PatientPage = {
    data: (ExamPatient & {
        examDate: string | null;
        examStatus: string | null;
        medicalRecordCode: string | null;
    })[];
    current_page: number;
    last_page: number;
    total: number;
    trangthai: { id: number; ten_trangthai: string }[];
};

export function PatientList({
    onSelect,
    disabled,
}: {
    onSelect: (patient: ExamPatient) => void;
    disabled: boolean;
}) {
    const [page, setPage] = useState(1);
    const [range, setRange] = useState(() => {
        const today = vietnamToday();
        return { from: today, to: today };
    });
    const [status, setStatus] = useState('');
    const [statuses, setStatuses] = useState<PatientPage['trangthai']>([]);
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState<PatientPage>();
    const [error, setError] = useState('');
    const { from, to } = range;
    const allDates = !from && !to;
    const rangeError =
        !allDates && (!from || !to)
            ? 'Vui lòng chọn đủ từ ngày và đến ngày.'
            : from > to
              ? 'Đến ngày phải bằng hoặc sau từ ngày.'
              : '';

    useEffect(() => {
        if (rangeError) return;
        const request = new AbortController();
        const filters = new URLSearchParams({ page: String(page) });
        if (allDates) {
            filters.set('tat_ca_ngay', '1');
        } else {
            filters.set('tu_ngay', from);
            filters.set('den_ngay', to);
        }
        if (status) filters.set('trangthai_id', status);
        examRequest<PatientPage>(`benh-nhan?${filters}`, {
            signal: request.signal,
        })
            .then((data) => {
                if (request.signal.aborted) return;
                if (data.current_page > data.last_page) {
                    setPage(data.last_page);
                } else {
                    setResult(data);
                    setStatuses(data.trangthai);
                }
            })
            .catch((failure: Error) => {
                if (!request.signal.aborted) setError(failure.message);
            });
        return () => request.abort();
    }, [page, allDates, from, to, status, attempt, rangeError]);

    function goTo(nextPage: number) {
        setResult(undefined);
        setError('');
        setPage(nextPage);
    }

    function openPatient(patient: ExamPatient) {
        if (!disabled) onSelect(patient);
    }

    function changeRange(nextFrom: string, nextTo: string) {
        if (nextFrom === from && nextTo === to) return;
        setRange({ from: nextFrom, to: nextTo });
        goTo(1);
    }

    return (
        <section
            className="kb-content his-patient-list"
            aria-labelledby="his-patient-list-title"
        >
            <div className="his-section-bar">
                <h2
                    id="his-patient-list-title"
                    className="his-section-bar__title"
                >
                    Danh sách bệnh nhân
                </h2>
            </div>
            <div className="kb-panel-body">
                <p>
                    Bấm đúp vào dòng bệnh nhân hoặc bấm Chọn để mở Khám lâm
                    sàng.
                </p>
                <div className="his-patient-list-filters">
                    <label className="his-field">
                        Từ ngày
                        <input
                            className="his-input"
                            type="date"
                            value={from}
                            aria-invalid={Boolean(rangeError)}
                            onChange={(event) =>
                                changeRange(event.target.value, to)
                            }
                        />
                    </label>
                    <label className="his-field">
                        Đến ngày
                        <input
                            className="his-input"
                            type="date"
                            value={to}
                            aria-invalid={Boolean(rangeError)}
                            onChange={(event) =>
                                changeRange(from, event.target.value)
                            }
                        />
                    </label>
                    <label className="his-field">
                        Trạng thái khám
                        <select
                            className="his-select"
                            value={status}
                            onChange={(event) => {
                                setStatus(event.target.value);
                                goTo(1);
                            }}
                        >
                            <option value="">Tất cả trạng thái</option>
                            {statuses.map(({ id, ten_trangthai }) => (
                                <option key={id} value={id}>
                                    {ten_trangthai}
                                </option>
                            ))}
                        </select>
                    </label>
                    <button
                        type="button"
                        className="his-btn his-btn--dashed"
                        onClick={() => {
                            const today = vietnamToday();
                            changeRange(today, today);
                        }}
                    >
                        Hôm nay
                    </button>
                    <button
                        type="button"
                        className="his-btn his-btn--dashed"
                        onClick={() => changeRange('', '')}
                    >
                        Tất cả ngày
                    </button>
                </div>
                {rangeError && <p role="alert">{rangeError}</p>}
                {error && (
                    <div className="his-form-actions">
                        <p role="alert">{error}</p>
                        <button
                            type="button"
                            className="his-btn his-btn--dashed"
                            onClick={() => {
                                setError('');
                                setAttempt((current) => current + 1);
                            }}
                        >
                            Thử lại
                        </button>
                    </div>
                )}
                {!result && !error && !rangeError && (
                    <div aria-busy="true">
                        <p
                            className="his-loading-inline"
                            role="status"
                            aria-live="polite"
                        >
                            <Spinner aria-hidden="true" />
                            <span>Đang tải danh sách bệnh nhân…</span>
                        </p>
                        <div className="his-table-scroll" aria-hidden="true">
                            <table className="his-table">
                                <tbody>
                                    {[1, 2, 3, 4, 5].map((row) => (
                                        <tr key={row}>
                                            <td>
                                                <Skeleton className="h-4 w-20" />
                                            </td>
                                            <td>
                                                <Skeleton className="h-4 w-20" />
                                            </td>
                                            <td>
                                                <Skeleton className="h-4 w-36" />
                                            </td>
                                            <td>
                                                <Skeleton className="h-4 w-24" />
                                            </td>
                                            <td>
                                                <Skeleton className="h-4 w-12" />
                                            </td>
                                            <td>
                                                <Skeleton className="h-4 w-40" />
                                            </td>
                                            <td>
                                                <Skeleton className="h-4 w-28" />
                                            </td>
                                            <td>
                                                <Skeleton className="h-4 w-24" />
                                            </td>
                                            <td>
                                                <Skeleton className="h-7 w-14" />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
                {result && (
                    <>
                        <div className="his-table-scroll">
                            <table className="his-table">
                                <thead>
                                    <tr>
                                        <th scope="col">Mã bệnh nhân</th>
                                        <th scope="col">Mã BA</th>
                                        <th scope="col">Tên bệnh nhân</th>
                                        <th scope="col">Ngày sinh</th>
                                        <th scope="col">Giới tính</th>
                                        <th scope="col">Địa chỉ</th>
                                        <th scope="col">Thời điểm khám</th>
                                        <th scope="col">Trạng thái khám</th>
                                        <th scope="col">Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {result.data.map((patient) => (
                                        <tr
                                            key={patient.id}
                                            onDoubleClick={() =>
                                                openPatient(patient)
                                            }
                                        >
                                            <td>{patient.code}</td>
                                            <td>
                                                {patient.medicalRecordCode ??
                                                    '—'}
                                            </td>
                                            <td>{patient.name}</td>
                                            <td>
                                                {formatBirthDate(
                                                    patient.birthDate,
                                                )}
                                            </td>
                                            <td>{patient.gender || '—'}</td>
                                            <td>{patient.address || '—'}</td>
                                            <td>
                                                {patient.examDate
                                                    ? examDateFormat.format(
                                                          new Date(
                                                              patient.examDate,
                                                          ),
                                                      )
                                                    : '—'}
                                            </td>
                                            <td>
                                                {patient.examStatus ??
                                                    'Chưa có lượt khám'}
                                            </td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="his-btn his-btn--dashed"
                                                    disabled={disabled}
                                                    aria-label={`Chọn ${patient.name}`}
                                                    onClick={() =>
                                                        openPatient(patient)
                                                    }
                                                >
                                                    Chọn
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                    {result.total === 0 && (
                                        <tr>
                                            <td
                                                colSpan={9}
                                                className="his-table-empty"
                                            >
                                                Không có bệnh nhân phù hợp với
                                                bộ lọc.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        {result.total > 0 && (
                            <div
                                className="his-form-actions"
                                aria-label="Phân trang bệnh nhân"
                            >
                                <button
                                    type="button"
                                    className="his-btn"
                                    disabled={page <= 1}
                                    onClick={() => goTo(page - 1)}
                                >
                                    Trang trước
                                </button>
                                <span>
                                    Trang {page}/{result.last_page} ·{' '}
                                    {result.total} hồ sơ
                                </span>
                                <button
                                    type="button"
                                    className="his-btn"
                                    disabled={page >= result.last_page}
                                    onClick={() => goTo(page + 1)}
                                >
                                    Trang sau
                                </button>
                            </div>
                        )}
                    </>
                )}
            </div>
        </section>
    );
}
