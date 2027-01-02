import { useCallback, useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { hisRequest } from '@/lib/his-request';
import '../../../../css/his-examination.css';
import '../../../../css/his-national-prescription.css';

const url = '/his/lien-thong-don-thuoc';
const statuses = [
    'Chưa liên thông',
    'Đang liên thông',
    'Thành công',
    'Lỗi liên thông',
    'Chờ xử lý hủy',
    'Đã hủy liên thông',
    'Lỗi hủy',
    'Chưa xác định',
];
const tabs = [
    'Tổng quan',
    'Đơn thuốc',
    'Cấu hình kết nối',
    'Bác sĩ liên thông',
    'Nhật ký',
] as const;
type Tab = (typeof tabs)[number];
type Receipt = {
    id: number;
    ngaytao: string;
    deleted_at: string | null;
    national_prescription_code: string | null;
    sync_status: number | null;
    queued_at: string | null;
    error_message: string | null;
    change_request: string | null;
};
type Page<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
};
type EventRow = {
    id: number;
    order_id: number | null;
    actor_id: number | null;
    action: string;
    http_status: number | null;
    created_at: string;
};
type Drug = {
    id: number;
    mathuoc: string;
    tenthuoc: string;
    ma_thuoc_quoc_gia: string | null;
};
type Config = {
    facility_code: string;
    code_prefix: string;
    password: string;
    lookup_app: string;
    lookup_key: string;
    treatment_code: string;
    auto_send: boolean;
};
type ServerConfig = {
    config: Partial<Config> | null;
    doctor: {
        doctor_code: string;
        token_expires_at: string | null;
        linked_at: string | null;
    } | null;
    doctorName: string;
};
const initialConfig: Config = {
    facility_code: '',
    code_prefix: '',
    password: '',
    lookup_app: '',
    lookup_key: '',
    treatment_code: '',
    auto_send: false,
};
type IndexData = {
    enabled: boolean;
    signatureRequired: boolean;
    stats: Record<string, number>;
    orders: Page<Receipt>;
};
type Detail = {
    reason: string | null;
    lines: (Omit<Drug, 'mathuoc'> & {
        mathuoc: string;
        soluong: string;
        cachdung: string;
    })[];
    logs: EventRow[];
};

const code = (id: number) => `DT${String(id).padStart(6, '0')}`;
const status = (row: Receipt) =>
    row.deleted_at
        ? 'Đã hủy tại HIS'
        : row.queued_at
          ? 'Trong hàng đợi'
          : statuses[row.sync_status ?? 0];

function statusTone(row: Receipt): string {
    if (row.deleted_at) return 'is-muted';
    if (row.queued_at || row.sync_status === 1) return 'is-info';
    if (row.sync_status === 2) return 'is-success';
    if (row.sync_status === 3 || row.sync_status === 6) return 'is-danger';
    if (row.sync_status === 4) return 'is-warn';
    return 'is-muted';
}

function statTone(value: number): string {
    if (value === 1) return 'is-info';
    if (value === 2) return 'is-success';
    if (value === 3) return 'is-danger';
    if (value === 4) return 'is-warn';
    return 'is-muted';
}

function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <label className="np-field">
            <span>{label}</span>
            {children}
        </label>
    );
}

function Logs({ rows }: { rows: EventRow[] }) {
    return (
        <div className="his-table-scroll">
            <table className="his-table">
                <thead>
                    <tr>
                        <th scope="col">Thời điểm</th>
                        <th scope="col">Đơn</th>
                        <th scope="col">Thao tác</th>
                        <th scope="col">Kết quả HTTP</th>
                        <th scope="col">Người thực hiện</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.length ? (
                        rows.map((row) => (
                            <tr key={row.id}>
                                <td>{row.created_at}</td>
                                <td className="np-code">
                                    {row.order_id ? code(row.order_id) : '—'}
                                </td>
                                <td>{row.action}</td>
                                <td>
                                    {row.http_status !== null ? (
                                        <span
                                            className={`np-badge ${row.http_status >= 200 && row.http_status < 300 ? 'is-success' : 'is-danger'}`}
                                        >
                                            {row.http_status}
                                        </span>
                                    ) : (
                                        '—'
                                    )}
                                </td>
                                <td>{row.actor_id ?? 'Hệ thống'}</td>
                            </tr>
                        ))
                    ) : (
                        <tr>
                            <td colSpan={5} className="his-table-empty">
                                Chưa có nhật ký.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );
}

export function NationalPrescription() {
    const [tab, setTab] = useState<Tab>('Tổng quan');
    const [index, setIndex] = useState<IndexData>();
    const [filters, setFilters] = useState({
        from: '',
        to: '',
        status: '',
        q: '',
    });
    const [page, setPage] = useState(1);
    const [query, setQuery] = useState('');
    const [config, setConfig] = useState(initialConfig);
    const [doctor, setDoctor] = useState({ doctor_code: '', password: '' });
    const [doctorName, setDoctorName] = useState('');
    const [linkedAt, setLinkedAt] = useState<string | null>(null);
    const [logs, setLogs] = useState<Page<EventRow>>();
    const [logPage, setLogPage] = useState(1);
    const [drugs, setDrugs] = useState<Drug[]>([]);
    const [drugId, setDrugId] = useState('');
    const [drugCode, setDrugCode] = useState('');
    const [selection, setSelection] = useState<number[]>([]);
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState('');
    const [dialog, setDialog] = useState<{
        row: Receipt;
        mode: 'detail' | 'finalize' | 'CANCEL' | 'REPLACE';
    }>();
    const [detail, setDetail] = useState<Detail>();
    const [reason, setReason] = useState('');
    const [signature, setSignature] = useState('');
    const [ordinary, setOrdinary] = useState(false);

    const load = useCallback(
        async (signal?: AbortSignal) => {
            const result = await hisRequest<IndexData>(
                `${url}/don?${query}&page=${page}`,
                { signal },
            );
            if (!signal?.aborted) setIndex(result);
        },
        [query, page],
    );

    useEffect(() => {
        const request = new AbortController();
        load(request.signal).catch((error: Error) => {
            if (!request.signal.aborted) setProblem(error.message);
        });
        return () => request.abort();
    }, [load]);

    useEffect(() => {
        const request = new AbortController();
        const options = { signal: request.signal };
        async function loadTab() {
            if (tab === 'Cấu hình kết nối' || tab === 'Bác sĩ liên thông') {
                const data = await hisRequest<ServerConfig>(
                    `${url}/cau-hinh`,
                    options,
                );
                if (request.signal.aborted) return;
                setConfig({
                    ...initialConfig,
                    ...data.config,
                    treatment_code: String(data.config?.treatment_code ?? ''),
                });
                setDoctor({
                    doctor_code: data.doctor?.doctor_code ?? '',
                    password: '',
                });
                setDoctorName(data.doctorName);
                setLinkedAt(data.doctor?.linked_at ?? null);
            }
            if (tab === 'Cấu hình kết nối')
                setDrugs(await hisRequest<Drug[]>(`${url}/thuoc`, options));
            if (tab === 'Nhật ký')
                setLogs(
                    await hisRequest<Page<EventRow>>(
                        `${url}/nhat-ky?page=${logPage}`,
                        options,
                    ),
                );
        }
        loadTab().catch((error: Error) => {
            if (!request.signal.aborted) setProblem(error.message);
        });
        return () => request.abort();
    }, [tab, logPage]);

    async function run(operation: () => Promise<void>) {
        if (busy) return;
        setBusy(true);
        setProblem('');
        try {
            await operation();
        } catch (error) {
            setProblem((error as Error).message);
        } finally {
            setBusy(false);
        }
    }

    const write = <T,>(path: string, data: object, method = 'POST') =>
        hisRequest<T>(`${url}/${path}`, { method, body: JSON.stringify(data) });

    function queue(ids: number[], check = false) {
        void run(async () => {
            const result = await write<{
                accepted: number[];
                errors: { id: number; message: string }[];
            }>('hang-doi', { ids, check });
            if (result.accepted.length)
                toast.success(`Đã tiếp nhận ${result.accepted.length} đơn.`);
            if (result.errors.length)
                setProblem(
                    result.errors
                        .map((entry) => `${code(entry.id)} · ${entry.message}`)
                        .join(' '),
                );
            setSelection([]);
            await load();
        });
    }

    function open(row: Receipt, mode: NonNullable<typeof dialog>['mode']) {
        setProblem('');
        setSignature('');
        setReason('');
        setOrdinary(false);
        setDetail(undefined);
        setDialog({ row, mode });
        if (mode === 'detail')
            void run(async () =>
                setDetail(await hisRequest<Detail>(`${url}/don/${row.id}`)),
            );
    }

    function submitDialog(event: FormEvent) {
        event.preventDefault();
        if (!dialog || dialog.mode === 'detail') return;
        void run(async () => {
            const { row, mode } = dialog;
            await write(
                `don/${row.id}/${mode === 'finalize' ? 'hoan-tat' : 'yeu-cau'}`,
                mode === 'finalize'
                    ? { ordinary, signature }
                    : { action: mode, reason },
            );
            setDialog(undefined);
            toast.success(
                mode === 'finalize'
                    ? 'Đã hoàn tất đơn tại HIS.'
                    : 'Đã lưu thao tác.',
            );
            await load();
        });
    }

    function saveConfig(event: FormEvent) {
        event.preventDefault();
        void run(async () => {
            await write(
                'cau-hinh',
                { ...config, treatment_code: config.treatment_code || null },
                'PUT',
            );
            setConfig((value) => ({ ...value, password: '', lookup_key: '' }));
            toast.success('Đã lưu cấu hình.');
        });
    }

    function connection(action: string) {
        void run(async () => {
            await write('xac-thuc', { action });
            if (action === 'LINK' || action === 'UNLINK') {
                const result = await hisRequest<ServerConfig>(
                    `${url}/cau-hinh`,
                );
                setLinkedAt(result.doctor?.linked_at ?? null);
            }
            toast.success('Cổng quốc gia đã xác nhận thao tác.');
        });
    }

    function filterByStatus(statusValue: number) {
        const nextFilters = {
            from: '',
            to: '',
            q: '',
            status: String(statusValue),
        };
        setFilters(nextFilters);
        setSelection([]);
        setPage(1);
        setQuery(
            new URLSearchParams({ status: String(statusValue) }).toString(),
        );
        setProblem('');
        setTab('Đơn thuốc');
    }

    const sendable = (row: Receipt) =>
        !row.deleted_at &&
        !!row.national_prescription_code &&
        !row.queued_at &&
        [0, 3].includes(row.sync_status ?? 0);

    return (
        <div className="his-exam-source">
            <div className="kb-workspace" aria-busy={busy}>
                <div className="ws-tabbar">
                    <nav
                        className="his-exam-tabs"
                        aria-label="Chức năng liên thông"
                    >
                        {tabs.map((item) => (
                            <button
                                type="button"
                                key={item}
                                className={
                                    item === tab ? 'ws-tab is-active' : 'ws-tab'
                                }
                                aria-pressed={item === tab}
                                onClick={() => {
                                    setTab(item);
                                    setProblem('');
                                }}
                            >
                                {item}
                            </button>
                        ))}
                    </nav>
                    <div className="his-exam-tab-actions np-tabbar-right">
                        {index && (
                            <span
                                className={`patient-tag ${index.enabled ? 'patient-tag--3' : 'patient-tag--1'}`}
                            >
                                {index.enabled
                                    ? 'Cổng quốc gia: Đang bật'
                                    : 'Cổng quốc gia: Đang tắt'}
                            </span>
                        )}
                        <button
                            type="button"
                            className="his-btn his-btn--sm"
                            disabled={busy}
                            onClick={() => void run(() => load())}
                        >
                            <RefreshCw size={14} aria-hidden="true" />
                            <span>Tải lại</span>
                        </button>
                    </div>
                </div>

                {busy && (
                    <div
                        className="his-processing-bar"
                        role="status"
                        aria-live="polite"
                    >
                        <Spinner aria-hidden="true" />
                        <span>Đang xử lý dữ liệu liên thông…</span>
                    </div>
                )}

                <div className="kb-layout">
                    <section
                        className="kb-content"
                        aria-label="Liên thông đơn thuốc quốc gia"
                    >
                        {index && !index.enabled && (
                            <p className="his-exam-status" role="status">
                                Kết nối quốc gia đang tắt. Bạn vẫn có thể lưu
                                cấu hình và chuẩn bị đơn thuốc tại HIS.
                            </p>
                        )}
                        {problem && !dialog && (
                            <p className="np-error" role="alert">
                                {problem}
                            </p>
                        )}

                        {tab === 'Tổng quan' && (
                            <div className="kb-card">
                                <div className="his-section-bar">
                                    <span className="his-section-bar__title">
                                        THỐNG KÊ ĐƠN THUỐC CÒN HIỆU LỰC
                                    </span>
                                    <div className="his-section-bar__actions">
                                        <button
                                            type="button"
                                            className="his-btn his-btn--primary his-btn--sm"
                                            onClick={() => setTab('Đơn thuốc')}
                                        >
                                            Xem danh sách đơn
                                        </button>
                                    </div>
                                </div>
                                <div className="kb-panel-body">
                                    <div
                                        className="np-stats"
                                        aria-label="Thống kê đơn còn hiệu lực"
                                    >
                                        {[0, 1, 2, 3, 4, 7].map((value) => (
                                            <button
                                                key={value}
                                                type="button"
                                                className={`np-stat-card ${statTone(value)}`}
                                                onClick={() =>
                                                    filterByStatus(value)
                                                }
                                            >
                                                <span className="np-stat-label">
                                                    {statuses[value]}
                                                </span>
                                                <strong className="np-stat-value">
                                                    {index?.stats[value] ?? 0}
                                                </strong>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {tab === 'Đơn thuốc' && (
                            <div className="kb-card">
                                <div className="his-section-bar">
                                    <span className="his-section-bar__title">
                                        DANH SÁCH ĐƠN THUỐC LIÊN THÔNG
                                    </span>
                                    <div className="his-section-bar__actions">
                                        <button
                                            type="button"
                                            className="his-btn his-btn--primary"
                                            disabled={
                                                !index?.enabled ||
                                                !selection.length ||
                                                busy
                                            }
                                            onClick={() => queue(selection)}
                                        >
                                            Gửi đã chọn
                                            {selection.length > 0
                                                ? ` (${selection.length})`
                                                : ''}
                                        </button>
                                        <button
                                            type="button"
                                            className="his-btn"
                                            disabled={busy}
                                            onClick={() =>
                                                void run(() => load())
                                            }
                                        >
                                            Làm mới
                                        </button>
                                    </div>
                                </div>

                                <div className="kb-panel-body">
                                    <form
                                        className="np-filter-grid"
                                        onSubmit={(event) => {
                                            event.preventDefault();
                                            setSelection([]);
                                            setPage(1);
                                            setQuery(
                                                new URLSearchParams(
                                                    Object.entries(
                                                        filters,
                                                    ).filter(
                                                        ([, value]) => value,
                                                    ),
                                                ).toString(),
                                            );
                                            setProblem('');
                                        }}
                                    >
                                        <Field label="Mã đơn">
                                            <input
                                                className="his-input"
                                                value={filters.q}
                                                onChange={(e) =>
                                                    setFilters({
                                                        ...filters,
                                                        q: e.target.value,
                                                    })
                                                }
                                                placeholder="VD: DT000123"
                                            />
                                        </Field>
                                        <Field label="Từ ngày">
                                            <input
                                                className="his-input"
                                                type="date"
                                                value={filters.from}
                                                onChange={(e) =>
                                                    setFilters({
                                                        ...filters,
                                                        from: e.target.value,
                                                    })
                                                }
                                            />
                                        </Field>
                                        <Field label="Đến ngày">
                                            <input
                                                className="his-input"
                                                type="date"
                                                value={filters.to}
                                                onChange={(e) =>
                                                    setFilters({
                                                        ...filters,
                                                        to: e.target.value,
                                                    })
                                                }
                                            />
                                        </Field>
                                        <Field label="Trạng thái">
                                            <select
                                                className="his-select"
                                                value={filters.status}
                                                onChange={(e) =>
                                                    setFilters({
                                                        ...filters,
                                                        status: e.target.value,
                                                    })
                                                }
                                            >
                                                <option value="">
                                                    Tất cả trạng thái
                                                </option>
                                                {statuses.map(
                                                    (label, value) => (
                                                        <option
                                                            key={label}
                                                            value={value}
                                                        >
                                                            {label}
                                                        </option>
                                                    ),
                                                )}
                                            </select>
                                        </Field>
                                        <div className="np-filter-actions">
                                            <button
                                                type="submit"
                                                className="his-btn his-btn--primary"
                                                disabled={busy}
                                            >
                                                Lọc
                                            </button>
                                        </div>
                                    </form>

                                    <div className="his-table-scroll">
                                        <table className="his-table">
                                            <thead>
                                                <tr>
                                                    <th
                                                        scope="col"
                                                        style={{
                                                            width: '48px',
                                                        }}
                                                    >
                                                        Chọn
                                                    </th>
                                                    <th scope="col">
                                                        Số phiếu
                                                    </th>
                                                    <th scope="col">
                                                        Ngày lập
                                                    </th>
                                                    <th scope="col">
                                                        Mã quốc gia
                                                    </th>
                                                    <th scope="col">
                                                        Trạng thái
                                                    </th>
                                                    <th scope="col">
                                                        Thao tác
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {index?.orders.data.length ? (
                                                    index.orders.data.map(
                                                        (row) => (
                                                            <tr key={row.id}>
                                                                <td>
                                                                    <input
                                                                        type="checkbox"
                                                                        aria-label={`Chọn ${code(row.id)}`}
                                                                        disabled={
                                                                            !sendable(
                                                                                row,
                                                                            )
                                                                        }
                                                                        checked={selection.includes(
                                                                            row.id,
                                                                        )}
                                                                        onChange={(
                                                                            event,
                                                                        ) =>
                                                                            setSelection(
                                                                                event
                                                                                    .target
                                                                                    .checked
                                                                                    ? [
                                                                                          ...selection,
                                                                                          row.id,
                                                                                      ]
                                                                                    : selection.filter(
                                                                                          (
                                                                                              id,
                                                                                          ) =>
                                                                                              id !==
                                                                                              row.id,
                                                                                      ),
                                                                            )
                                                                        }
                                                                    />
                                                                </td>
                                                                <td className="np-code">
                                                                    {code(
                                                                        row.id,
                                                                    )}
                                                                </td>
                                                                <td>
                                                                    {
                                                                        row.ngaytao
                                                                    }
                                                                </td>
                                                                <td className="np-code">
                                                                    {row.national_prescription_code ??
                                                                        '—'}
                                                                </td>
                                                                <td>
                                                                    <span
                                                                        className={`np-badge ${statusTone(row)}`}
                                                                    >
                                                                        {status(
                                                                            row,
                                                                        )}
                                                                    </span>
                                                                    {row.error_message && (
                                                                        <small className="np-detail">
                                                                            {
                                                                                row.error_message
                                                                            }
                                                                        </small>
                                                                    )}
                                                                </td>
                                                                <td>
                                                                    <div className="np-row-actions">
                                                                        <button
                                                                            type="button"
                                                                            className="his-btn his-btn--sm"
                                                                            disabled={
                                                                                busy
                                                                            }
                                                                            onClick={() =>
                                                                                open(
                                                                                    row,
                                                                                    'detail',
                                                                                )
                                                                            }
                                                                        >
                                                                            Chi
                                                                            tiết
                                                                        </button>
                                                                        {!row.deleted_at &&
                                                                            !row.national_prescription_code && (
                                                                                <button
                                                                                    type="button"
                                                                                    className="his-btn his-btn--primary his-btn--sm"
                                                                                    onClick={() =>
                                                                                        open(
                                                                                            row,
                                                                                            'finalize',
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    Hoàn
                                                                                    tất
                                                                                </button>
                                                                            )}
                                                                        {sendable(
                                                                            row,
                                                                        ) && (
                                                                            <button
                                                                                type="button"
                                                                                className="his-btn his-btn--primary his-btn--sm"
                                                                                disabled={
                                                                                    !index.enabled ||
                                                                                    busy
                                                                                }
                                                                                onClick={() =>
                                                                                    queue(
                                                                                        [
                                                                                            row.id,
                                                                                        ],
                                                                                    )
                                                                                }
                                                                            >
                                                                                {row.sync_status ===
                                                                                3
                                                                                    ? 'Gửi lại'
                                                                                    : 'Gửi'}
                                                                            </button>
                                                                        )}
                                                                        {row.sync_status ===
                                                                            7 && (
                                                                            <button
                                                                                type="button"
                                                                                className="his-btn his-btn--primary his-btn--sm"
                                                                                disabled={
                                                                                    !index.enabled ||
                                                                                    busy
                                                                                }
                                                                                onClick={() =>
                                                                                    queue(
                                                                                        [
                                                                                            row.id,
                                                                                        ],
                                                                                        true,
                                                                                    )
                                                                                }
                                                                            >
                                                                                Đối
                                                                                soát
                                                                            </button>
                                                                        )}
                                                                        {!row.deleted_at &&
                                                                            [
                                                                                0,
                                                                                2,
                                                                            ].includes(
                                                                                row.sync_status ??
                                                                                    0,
                                                                            ) && (
                                                                                <button
                                                                                    type="button"
                                                                                    className="his-btn his-btn--danger-outline his-btn--sm"
                                                                                    onClick={() =>
                                                                                        open(
                                                                                            row,
                                                                                            'CANCEL',
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    Hủy
                                                                                </button>
                                                                            )}
                                                                        {row.sync_status ===
                                                                            2 && (
                                                                            <button
                                                                                type="button"
                                                                                className="his-btn his-btn--sm"
                                                                                onClick={() =>
                                                                                    open(
                                                                                        row,
                                                                                        'REPLACE',
                                                                                    )
                                                                                }
                                                                            >
                                                                                Yêu
                                                                                cầu
                                                                                thay
                                                                                thế
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        ),
                                                    )
                                                ) : (
                                                    <tr>
                                                        <td
                                                            colSpan={6}
                                                            className="his-table-empty"
                                                        >
                                                            {index
                                                                ? 'Không có đơn phù hợp.'
                                                                : 'Đang tải…'}
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                {index && (
                                    <Pager
                                        page={index.orders}
                                        onPage={(value) => {
                                            setPage(value);
                                            setSelection([]);
                                        }}
                                    />
                                )}
                            </div>
                        )}

                        {tab === 'Cấu hình kết nối' && (
                            <div className="np-config-grid">
                                <form className="kb-card" onSubmit={saveConfig}>
                                    <div className="his-section-bar">
                                        <span className="his-section-bar__title">
                                            THÔNG TIN CƠ SỞ KCB
                                        </span>
                                    </div>
                                    <div className="kb-panel-body">
                                        <div className="kb-grid-2">
                                            <Field label="Mã liên thông cơ sở">
                                                <input
                                                    className="his-input"
                                                    required
                                                    value={config.facility_code}
                                                    onChange={(e) =>
                                                        setConfig({
                                                            ...config,
                                                            facility_code:
                                                                e.target.value,
                                                        })
                                                    }
                                                />
                                            </Field>
                                            <Field label="Mã cơ sở KCB dùng làm tiền tố (5 ký tự)">
                                                <input
                                                    className="his-input"
                                                    required
                                                    minLength={5}
                                                    maxLength={5}
                                                    value={config.code_prefix}
                                                    onChange={(e) =>
                                                        setConfig({
                                                            ...config,
                                                            code_prefix:
                                                                e.target.value,
                                                        })
                                                    }
                                                />
                                            </Field>
                                            <Field label="Mật khẩu cơ sở">
                                                <input
                                                    className="his-input"
                                                    type="password"
                                                    autoComplete="new-password"
                                                    placeholder="Để trống để giữ mật khẩu đã lưu"
                                                    value={config.password}
                                                    onChange={(e) =>
                                                        setConfig({
                                                            ...config,
                                                            password:
                                                                e.target.value,
                                                        })
                                                    }
                                                />
                                            </Field>
                                            <Field label="Mã hình thức điều trị được cấp">
                                                <input
                                                    className="his-input"
                                                    type="number"
                                                    min={1}
                                                    value={
                                                        config.treatment_code
                                                    }
                                                    onChange={(e) =>
                                                        setConfig({
                                                            ...config,
                                                            treatment_code:
                                                                e.target.value,
                                                        })
                                                    }
                                                />
                                            </Field>
                                            <Field label="app-name tra cứu">
                                                <input
                                                    className="his-input"
                                                    value={config.lookup_app}
                                                    onChange={(e) =>
                                                        setConfig({
                                                            ...config,
                                                            lookup_app:
                                                                e.target.value,
                                                        })
                                                    }
                                                />
                                            </Field>
                                            <Field label="app-key tra cứu">
                                                <input
                                                    className="his-input"
                                                    type="password"
                                                    autoComplete="new-password"
                                                    placeholder="Để trống để giữ khóa đã lưu"
                                                    value={config.lookup_key}
                                                    onChange={(e) =>
                                                        setConfig({
                                                            ...config,
                                                            lookup_key:
                                                                e.target.value,
                                                        })
                                                    }
                                                />
                                            </Field>
                                        </div>
                                        <label className="his-check">
                                            <input
                                                type="checkbox"
                                                checked={config.auto_send}
                                                onChange={(e) =>
                                                    setConfig({
                                                        ...config,
                                                        auto_send:
                                                            e.target.checked,
                                                    })
                                                }
                                            />
                                            Tự đưa đơn đã hoàn tất vào hàng đợi
                                        </label>
                                    </div>
                                    <div className="template-save-bar">
                                        <button
                                            type="button"
                                            className="his-btn"
                                            disabled={busy || !index?.enabled}
                                            onClick={() =>
                                                connection('FACILITY')
                                            }
                                        >
                                            Xác thực cơ sở
                                        </button>
                                        <button
                                            type="submit"
                                            className="his-btn his-btn--primary"
                                            disabled={busy}
                                        >
                                            Lưu cấu hình
                                        </button>
                                    </div>
                                </form>

                                <form
                                    className="kb-card"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        void run(async () => {
                                            await write(
                                                `thuoc/${drugId}`,
                                                {
                                                    national_code:
                                                        drugCode || null,
                                                },
                                                'PATCH',
                                            );
                                            setDrugs(
                                                await hisRequest<Drug[]>(
                                                    `${url}/thuoc`,
                                                ),
                                            );
                                            toast.success(
                                                'Đã lưu mã thuốc quốc gia.',
                                            );
                                        });
                                    }}
                                >
                                    <div className="his-section-bar">
                                        <span className="his-section-bar__title">
                                            ÁNH XẠ MÃ THUỐC QUỐC GIA
                                        </span>
                                    </div>
                                    <div className="kb-panel-body">
                                        <Field label="Thuốc trong HIS">
                                            <select
                                                className="his-select"
                                                required
                                                value={drugId}
                                                onChange={(e) => {
                                                    setDrugId(e.target.value);
                                                    setDrugCode(
                                                        drugs.find(
                                                            (drug) =>
                                                                String(
                                                                    drug.id,
                                                                ) ===
                                                                e.target.value,
                                                        )?.ma_thuoc_quoc_gia ??
                                                            '',
                                                    );
                                                }}
                                            >
                                                <option value="">
                                                    Chọn thuốc
                                                </option>
                                                {drugs.map((drug) => (
                                                    <option
                                                        key={drug.id}
                                                        value={drug.id}
                                                    >
                                                        {drug.mathuoc} ·{' '}
                                                        {drug.tenthuoc}
                                                    </option>
                                                ))}
                                            </select>
                                        </Field>
                                        <Field label="Mã thuốc quốc gia">
                                            <input
                                                className="his-input"
                                                value={drugCode}
                                                maxLength={20}
                                                placeholder="Nhập mã thuốc trên cổng quốc gia"
                                                onChange={(e) =>
                                                    setDrugCode(e.target.value)
                                                }
                                            />
                                        </Field>
                                    </div>
                                    <div className="template-save-bar">
                                        <button
                                            type="submit"
                                            className="his-btn his-btn--primary"
                                            disabled={!drugId || busy}
                                        >
                                            Lưu ánh xạ
                                        </button>
                                    </div>
                                </form>
                            </div>
                        )}

                        {tab === 'Bác sĩ liên thông' && (
                            <form
                                className="kb-card np-doctor-card"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    void run(async () => {
                                        await write('bac-si', doctor, 'PUT');
                                        setDoctor({ ...doctor, password: '' });
                                        toast.success(
                                            'Đã lưu thông tin bác sĩ.',
                                        );
                                    });
                                }}
                            >
                                <div className="his-section-bar">
                                    <span className="his-section-bar__title">
                                        BÁC SĨ LIÊN THÔNG
                                        {doctorName ? ` · ${doctorName}` : ''}
                                    </span>
                                    {linkedAt && (
                                        <span className="patient-tag patient-tag--3">
                                            Đã liên kết · {linkedAt}
                                        </span>
                                    )}
                                </div>
                                <div className="kb-panel-body">
                                    <div className="kb-grid-2">
                                        <Field label="Mã liên thông bác sĩ">
                                            <input
                                                className="his-input"
                                                required
                                                value={doctor.doctor_code}
                                                onChange={(e) =>
                                                    setDoctor({
                                                        ...doctor,
                                                        doctor_code:
                                                            e.target.value,
                                                    })
                                                }
                                            />
                                        </Field>
                                        <Field label="Mật khẩu bác sĩ">
                                            <input
                                                className="his-input"
                                                type="password"
                                                autoComplete="new-password"
                                                placeholder="Để trống để giữ mật khẩu đã lưu"
                                                value={doctor.password}
                                                onChange={(e) =>
                                                    setDoctor({
                                                        ...doctor,
                                                        password:
                                                            e.target.value,
                                                    })
                                                }
                                            />
                                        </Field>
                                    </div>
                                </div>
                                <div className="template-save-bar">
                                    <button
                                        type="button"
                                        className="his-btn"
                                        disabled={busy || !index?.enabled}
                                        onClick={() => connection('DOCTOR')}
                                    >
                                        Xác thực bác sĩ
                                    </button>
                                    <button
                                        type="button"
                                        className="his-btn"
                                        disabled={busy || !index?.enabled}
                                        onClick={() => connection('LINK')}
                                    >
                                        Liên kết cơ sở
                                    </button>
                                    <button
                                        type="button"
                                        className="his-btn his-btn--danger-outline"
                                        disabled={busy || !index?.enabled}
                                        onClick={() => connection('UNLINK')}
                                    >
                                        Gỡ liên kết
                                    </button>
                                    <button
                                        type="submit"
                                        className="his-btn his-btn--primary"
                                        disabled={busy}
                                    >
                                        Lưu bác sĩ
                                    </button>
                                </div>
                            </form>
                        )}

                        {tab === 'Nhật ký' && (
                            <div className="kb-card">
                                <div className="his-section-bar">
                                    <span className="his-section-bar__title">
                                        NHẬT KÝ LIÊN THÔNG ĐƠN THUỐC
                                    </span>
                                </div>
                                <div className="kb-panel-body">
                                    <Logs rows={logs?.data ?? []} />
                                </div>
                                {logs && (
                                    <Pager page={logs} onPage={setLogPage} />
                                )}
                            </div>
                        )}
                    </section>
                </div>
            </div>

            <Dialog
                open={!!dialog}
                onOpenChange={(open) => {
                    if (!open && !busy) setDialog(undefined);
                }}
            >
                {dialog && (
                    <DialogContent className="max-h-[85svh] overflow-auto sm:max-w-2xl">
                        <DialogHeader>
                            <DialogTitle>
                                {code(dialog.row.id)} ·{' '}
                                {dialog.mode === 'detail'
                                    ? 'Chi tiết đơn thuốc'
                                    : dialog.mode === 'finalize'
                                      ? 'Hoàn tất đơn thuốc'
                                      : dialog.mode === 'CANCEL'
                                        ? 'Hủy đơn liên thông'
                                        : 'Yêu cầu thay thế đơn'}
                            </DialogTitle>
                            <DialogDescription>
                                {status(dialog.row)}
                            </DialogDescription>
                        </DialogHeader>
                        {problem && (
                            <p className="np-error" role="alert">
                                {problem}
                            </p>
                        )}
                        {dialog.mode === 'detail' ? (
                            !detail ? (
                                <p
                                    className="py-4 text-center text-sm text-[#456170]"
                                    role="status"
                                >
                                    Đang tải chi tiết đơn…
                                </p>
                            ) : (
                                <div className="grid gap-4">
                                    <div className="overflow-x-auto rounded-md border border-slate-200">
                                        <table className="w-full text-left text-sm">
                                            <thead>
                                                <tr className="border-b border-slate-200 bg-[#e8eef5] text-[#004f9e]">
                                                    <th
                                                        scope="col"
                                                        className="px-3 py-2 font-semibold"
                                                    >
                                                        Tên thuốc
                                                    </th>
                                                    <th
                                                        scope="col"
                                                        className="px-3 py-2 font-semibold"
                                                    >
                                                        SL
                                                    </th>
                                                    <th
                                                        scope="col"
                                                        className="px-3 py-2 font-semibold"
                                                    >
                                                        Mã quốc gia
                                                    </th>
                                                    <th
                                                        scope="col"
                                                        className="px-3 py-2 font-semibold"
                                                    >
                                                        Cách dùng
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {detail.lines.map((line) => (
                                                    <tr
                                                        key={line.id}
                                                        className="border-b border-slate-100"
                                                    >
                                                        <td className="px-3 py-2 font-medium text-[#163344]">
                                                            {line.tenthuoc}
                                                        </td>
                                                        <td className="px-3 py-2">
                                                            {line.soluong}
                                                        </td>
                                                        <td className="px-3 py-2">
                                                            {line.ma_thuoc_quoc_gia ??
                                                                'Chưa có mã quốc gia'}
                                                        </td>
                                                        <td className="px-3 py-2">
                                                            {line.cachdung ||
                                                                '—'}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                    {detail.reason && (
                                        <p className="rounded-md bg-[#f8fbff] px-3 py-2 text-sm text-[#163344]">
                                            <strong>Lý do yêu cầu:</strong>{' '}
                                            {detail.reason}
                                        </p>
                                    )}
                                    <div className="grid gap-2">
                                        <h3 className="text-sm font-semibold text-[#163344]">
                                            Lịch sử thao tác
                                        </h3>
                                        <div className="overflow-x-auto rounded-md border border-slate-200">
                                            <table className="w-full text-left text-sm">
                                                <thead>
                                                    <tr className="border-b border-slate-200 bg-[#e8eef5] text-[#004f9e]">
                                                        <th
                                                            scope="col"
                                                            className="px-3 py-2 font-semibold"
                                                        >
                                                            Thời điểm
                                                        </th>
                                                        <th
                                                            scope="col"
                                                            className="px-3 py-2 font-semibold"
                                                        >
                                                            Thao tác
                                                        </th>
                                                        <th
                                                            scope="col"
                                                            className="px-3 py-2 font-semibold"
                                                        >
                                                            HTTP
                                                        </th>
                                                        <th
                                                            scope="col"
                                                            className="px-3 py-2 font-semibold"
                                                        >
                                                            Người thực hiện
                                                        </th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {detail.logs.length ? (
                                                        detail.logs.map(
                                                            (row) => (
                                                                <tr
                                                                    key={row.id}
                                                                    className="border-b border-slate-100"
                                                                >
                                                                    <td className="px-3 py-2 whitespace-nowrap">
                                                                        {
                                                                            row.created_at
                                                                        }
                                                                    </td>
                                                                    <td className="px-3 py-2">
                                                                        {
                                                                            row.action
                                                                        }
                                                                    </td>
                                                                    <td className="px-3 py-2">
                                                                        {row.http_status ??
                                                                            '—'}
                                                                    </td>
                                                                    <td className="px-3 py-2">
                                                                        {row.actor_id ??
                                                                            'Hệ thống'}
                                                                    </td>
                                                                </tr>
                                                            ),
                                                        )
                                                    ) : (
                                                        <tr>
                                                            <td
                                                                colSpan={4}
                                                                className="px-3 py-4 text-center text-[#456170]"
                                                            >
                                                                Chưa có nhật ký.
                                                            </td>
                                                        </tr>
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                    <DialogFooter>
                                        <button
                                            type="button"
                                            className="his-btn"
                                            onClick={() => setDialog(undefined)}
                                        >
                                            Đóng
                                        </button>
                                    </DialogFooter>
                                </div>
                            )
                        ) : (
                            <form
                                className="grid gap-4"
                                onSubmit={submitDialog}
                            >
                                {dialog.mode === 'finalize' ? (
                                    <>
                                        <label className="flex cursor-pointer items-center gap-2 text-sm text-[#163344]">
                                            <input
                                                type="checkbox"
                                                required
                                                checked={ordinary}
                                                onChange={(e) =>
                                                    setOrdinary(
                                                        e.target.checked,
                                                    )
                                                }
                                            />
                                            <span>
                                                Tôi xác nhận đây là đơn thuốc
                                                thông thường.
                                            </span>
                                        </label>
                                        <div>
                                            <a
                                                href={`${url}/don/${dialog.row.id}/ban-ky`}
                                                className="his-btn his-btn--sm"
                                            >
                                                Tải dữ liệu để ký (có thông tin
                                                bệnh nhân)
                                            </a>
                                        </div>
                                        <Field label="Chữ ký số do hệ thống ký cung cấp">
                                            <textarea
                                                className="his-textarea"
                                                rows={3}
                                                maxLength={100000}
                                                required={
                                                    index?.signatureRequired
                                                }
                                                value={signature}
                                                onChange={(e) =>
                                                    setSignature(e.target.value)
                                                }
                                            />
                                        </Field>
                                    </>
                                ) : (
                                    <>
                                        {dialog.row.sync_status === 2 && (
                                            <p className="rounded-md bg-[#fff7e6] px-3 py-2 text-sm text-[#854d0e]">
                                                Yêu cầu được lưu để đối soát nội
                                                bộ. Đơn vẫn có hiệu lực cho đến
                                                khi có xác nhận từ cổng.
                                            </p>
                                        )}
                                        <Field label="Lý do">
                                            <input
                                                className="his-input"
                                                required
                                                maxLength={500}
                                                value={reason}
                                                onChange={(e) =>
                                                    setReason(e.target.value)
                                                }
                                            />
                                        </Field>
                                    </>
                                )}
                                <DialogFooter>
                                    <button
                                        type="button"
                                        className="his-btn"
                                        disabled={busy}
                                        onClick={() => setDialog(undefined)}
                                    >
                                        Đóng
                                    </button>
                                    <button
                                        type="submit"
                                        className={
                                            dialog.mode === 'CANCEL'
                                                ? 'his-btn his-btn--danger'
                                                : 'his-btn his-btn--primary'
                                        }
                                        disabled={busy}
                                    >
                                        {busy ? 'Đang xử lý…' : 'Xác nhận'}
                                    </button>
                                </DialogFooter>
                            </form>
                        )}
                    </DialogContent>
                )}
            </Dialog>
        </div>
    );
}

function Pager({
    page,
    onPage,
}: {
    page: Page<unknown>;
    onPage: (page: number) => void;
}) {
    return (
        <div className="table-footer-bar">
            <span>
                Trang {page.current_page}/{page.last_page} · {page.total} mục
            </span>
            <div className="np-row-actions">
                <button
                    type="button"
                    className="his-btn his-btn--sm"
                    disabled={page.current_page <= 1}
                    onClick={() => onPage(page.current_page - 1)}
                >
                    Trang trước
                </button>
                <button
                    type="button"
                    className="his-btn his-btn--sm"
                    disabled={page.current_page >= page.last_page}
                    onClick={() => onPage(page.current_page + 1)}
                >
                    Trang sau
                </button>
            </div>
        </div>
    );
}
