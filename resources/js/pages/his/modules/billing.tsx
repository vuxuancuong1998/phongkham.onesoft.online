import { router, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Volume2 } from 'lucide-react';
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
import { activeVisitKey } from '@/lib/his-active-visit';
import { hisRequest } from '@/lib/his-request';
import { khamBenh } from '@/routes/his';
import type { Auth } from '@/types/auth';
import { ExamTabbar } from './examination/exam-tabbar';
import { formatBirthDate, patientAge } from './examination/patient';
import '../../../../css/his-examination.css';
import '../../../../css/his-billing.css';

type BillingLine = {
    id: string;
    group: string;
    name: string;
    qty: string | number;
    price: string | null;
};

type BillingVisit = {
    id: number;
    patientCode?: string | null;
    patientName: string;
    patientBirthDate?: string | null;
    medicalRecordCode?: string | null;
    statusId?: number | null;
    closed: boolean;
    statusName: string | null;
    advance: string;
    refund: string;
    paid: string;
    discount: string;
    total: string;
    incomplete: boolean;
    lines: BillingLine[];
    receipts: {
        id: number;
        code: string;
        type: string;
        approvedAt: string | null;
        cancelled: boolean;
    }[];
};

const emptyVisit: BillingVisit = {
    id: 0,
    patientCode: null,
    patientName: '',
    patientBirthDate: null,
    medicalRecordCode: null,
    statusId: null,
    closed: false,
    statusName: null,
    advance: '0',
    refund: '0',
    paid: '0',
    discount: '0',
    total: '0',
    incomplete: false,
    lines: [],
    receipts: [],
};
const billingUrl = '/his/thanh-toan/luot-kham';
const cents = (value: string) => Math.round(Number(value) * 100);

const moneyVi = new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});
const qtyVi = new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
});

// Thêm hoặc bỏ một mục tại đây để chỉnh cột trên màn thanh toán.
const billingColumns: {
    key: string;
    label: string;
    className?: string;
    style: { width?: string; minWidth?: string };
    render: (line: BillingLine, index: number) => string | number;
}[] = [
    {
        key: 'index',
        label: 'STT',
        style: { width: '48px' },
        render: (_line, index) => index,
    },
    {
        key: 'name',
        label: 'Tên dịch vụ',
        className: 'bl-cell-wrap',
        style: { minWidth: '250px' },
        render: (line) => line.name,
    },
    {
        key: 'qty',
        label: 'SL',
        className: 'is-num',
        style: { width: '96px' },
        render: (line) => qtyVi.format(Number(line.qty)),
    },
    {
        key: 'price',
        label: 'Giá tiền',
        className: 'is-num',
        style: { width: '132px' },
        render: (line) =>
            line.price === null ? '—' : moneyVi.format(Number(line.price)),
    },
];

export function Billing() {
    const { auth, adminClinic } = usePage<{
        auth: Auth;
        adminClinic?: { id: number } | null;
    }>().props;
    const clinicId = adminClinic?.id;
    const userId = auth.user.id;
    const [details, setDetails] = useState<BillingVisit>();
    const [collapsedKeys, setCollapsedKeys] = useState<string[]>([]);
    const [paymentType, setPaymentType] = useState('TIENMAT');
    const [saving, setSaving] = useState(false);
    const [loading, setLoading] = useState(true);
    const [cancelOpen, setCancelOpen] = useState(false);
    const [cancelReason, setCancelReason] = useState('');
    const [cancelError, setCancelError] = useState('');
    const [cancelling, setCancelling] = useState(false);
    const pendingRequest = useRef<{ payload: string; key: string } | null>(
        null,
    );

    const visit = details ?? emptyVisit;
    const latestReceipt = visit.receipts.find((item) => !item.cancelled);
    const settlement = visit.receipts.find(
        (item) => !item.cancelled && item.type === 'THU_TIEN',
    );
    const approved = settlement?.approvedAt;
    const cancelBlocked = approved
        ? 'Cần bỏ duyệt kế toán trước khi hủy phiếu thu.'
        : settlement?.id !== latestReceipt?.id
          ? 'Cần xử lý phiếu phát sinh sau phiếu thu trước khi hủy.'
          : '';
    const visitUrl = `${billingUrl}/${visit.id}`;
    const age = visit.patientBirthDate
        ? patientAge(visit.patientBirthDate)
        : null;

    useEffect(() => {
        const activeVisitId = Number(
            sessionStorage.getItem(activeVisitKey(userId, clinicId)),
        );
        if (!Number.isSafeInteger(activeVisitId) || activeVisitId < 1) {
            setLoading(false);
            return;
        }

        const request = new AbortController();
        hisRequest<BillingVisit>(`${billingUrl}/${activeVisitId}`, {
            signal: request.signal,
        })
            .then((result) => {
                if (!request.signal.aborted) setDetails(result);
            })
            .catch((error: Error) => {
                if (!request.signal.aborted) toast.error(error.message);
            })
            .finally(() => {
                if (!request.signal.aborted) setLoading(false);
            });
        return () => request.abort();
    }, [userId, clinicId]);

    const groups = new Map<string, BillingLine[]>();
    for (const line of visit.lines) {
        const groupLines = groups.get(line.group) ?? [];
        groupLines.push(line);
        groups.set(line.group, groupLines);
    }
    const groupedLines = Array.from(groups.entries());

    const balance =
        cents(visit.total) -
        cents(visit.discount) -
        cents(visit.advance) -
        cents(visit.paid) +
        cents(visit.refund);
    const finalPayment = Math.max(0, balance) / 100;
    const canPay =
        Boolean(visit.id && visit.lines.length) &&
        !visit.closed &&
        !visit.incomplete &&
        !loading &&
        !saving &&
        !cancelling;
    const statusTagClass = visit.closed
        ? 'patient-tag--3'
        : visit.id
          ? `patient-tag--${visit.statusId ?? 2}`
          : 'patient-tag--new';

    function toggleCollapse(key: string) {
        setCollapsedKeys((current) =>
            current.includes(key)
                ? current.filter((k) => k !== key)
                : [...current, key],
        );
    }

    async function handleSaveReceipt() {
        if (!canPay) return;
        const input = {
            type: 'THU_TIEN',
            amount: finalPayment.toFixed(2),
            discount: '0',
            paymentType,
            counter: 2,
        };
        const payload = JSON.stringify(input);
        if (pendingRequest.current?.payload !== payload)
            pendingRequest.current = { payload, key: crypto.randomUUID() };

        setSaving(true);
        try {
            const result = await hisRequest<{ code: string }>(
                `${visitUrl}/phieu`,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        ...input,
                        key: pendingRequest.current.key,
                    }),
                },
            );
            setDetails(await hisRequest<BillingVisit>(visitUrl));
            pendingRequest.current = null;
            toast.success(`Đã lưu phiếu ${result.code}.`);
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setSaving(false);
        }
    }

    async function handleCancelPayment() {
        if (!settlement || cancelling || cancelBlocked || !cancelReason.trim())
            return;
        setCancelling(true);
        setCancelError('');
        try {
            await hisRequest(`${visitUrl}/phieu/${settlement.id}/huy`, {
                method: 'PATCH',
                body: JSON.stringify({ reason: cancelReason.trim() }),
            });
            pendingRequest.current = null;
            setDetails(await hisRequest<BillingVisit>(visitUrl));
            setCancelOpen(false);
            toast.success(`Đã hủy thanh toán phiếu ${settlement.code}.`);
        } catch (error) {
            setCancelError((error as Error).message);
        } finally {
            setCancelling(false);
        }
    }

    return (
        <div className="his-exam-source">
            <Dialog
                open={cancelOpen}
                onOpenChange={(open) => {
                    if (!cancelling) setCancelOpen(open);
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            Hủy thanh toán {settlement?.code}
                        </DialogTitle>
                        <DialogDescription>
                            Phiếu thu viện phí sẽ bị hủy và số tiền cần thu sẽ
                            được tính lại.
                        </DialogDescription>
                    </DialogHeader>
                    {cancelBlocked ? (
                        <p className="text-sm text-[#456170]" role="status">
                            {cancelBlocked}
                        </p>
                    ) : (
                        <form
                            className="grid gap-4"
                            onSubmit={(event) => {
                                event.preventDefault();
                                void handleCancelPayment();
                            }}
                        >
                            <label className="grid gap-1.5 text-sm font-medium text-[#163344]">
                                <span>Lý do hủy</span>
                                <textarea
                                    className="his-textarea"
                                    rows={3}
                                    required
                                    maxLength={500}
                                    value={cancelReason}
                                    disabled={cancelling}
                                    onChange={(event) =>
                                        setCancelReason(event.target.value)
                                    }
                                />
                            </label>
                            {cancelError && (
                                <p
                                    className="text-sm text-red-700"
                                    role="alert"
                                >
                                    {cancelError}
                                </p>
                            )}
                            <DialogFooter>
                                <button
                                    type="button"
                                    className="his-btn"
                                    disabled={cancelling}
                                    onClick={() => setCancelOpen(false)}
                                >
                                    Đóng
                                </button>
                                <button
                                    type="submit"
                                    className="his-btn his-btn--danger"
                                    disabled={
                                        cancelling || !cancelReason.trim()
                                    }
                                >
                                    {cancelling ? 'Đang hủy…' : 'Xác nhận hủy'}
                                </button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
            <div className="kb-workspace" aria-busy={loading || saving}>
                <ExamTabbar
                    active="thanh-toan"
                    onSelect={(tab) =>
                        router.visit(khamBenh.url({ query: { tab } }))
                    }
                />
                {(loading || saving) && (
                    <div
                        className="his-processing-bar"
                        role="status"
                        aria-live="polite"
                    >
                        <Spinner aria-hidden="true" />
                        <span>
                            {saving
                                ? 'Đang lưu phiếu thanh toán…'
                                : 'Đang tải thông tin thanh toán…'}
                        </span>
                    </div>
                )}

                <div className="kb-layout">
                    <section
                        className="kb-content"
                        aria-label="Hồ sơ thanh toán"
                    >
                        <div className="patient-banner">
                            <div className="patient-banner__left">
                                <span className="patient-banner__info">
                                    Mã BN{' '}
                                    <strong>{visit.patientCode || '—'}</strong>
                                </span>
                                <span className="patient-banner__info">
                                    Mã BA{' '}
                                    <strong>
                                        {visit.medicalRecordCode || '—'}
                                    </strong>
                                </span>
                                <span className="patient-banner__name">
                                    {loading
                                        ? 'Đang tải lượt khám…'
                                        : visit.id
                                          ? visit.patientName
                                          : 'Chưa chọn lượt khám trong màn Khám bệnh'}
                                </span>
                                {visit.patientBirthDate && (
                                    <span className="patient-banner__info">
                                        {formatBirthDate(
                                            visit.patientBirthDate,
                                        )}
                                        {age !== null && ` (${age} tuổi)`}
                                    </span>
                                )}
                                <span
                                    className={`patient-tag ${statusTagClass}`}
                                >
                                    {visit.id
                                        ? (visit.statusName ??
                                          (visit.closed
                                              ? 'Đã thanh toán'
                                              : 'Chưa thanh toán'))
                                        : 'Chưa chọn lượt khám'}
                                </span>
                                {approved && (
                                    <span className="patient-tag patient-tag--2">
                                        Đã duyệt KT
                                    </span>
                                )}
                            </div>
                            <div className="patient-banner__right">
                                <span className="patient-banner__cost">
                                    Tổng chi phí{' '}
                                    <strong>
                                        {moneyVi.format(Number(visit.total))}
                                    </strong>
                                    {visit.incomplete && (
                                        <span> (còn mục chưa có giá)</span>
                                    )}
                                </span>
                                <button
                                    type="button"
                                    className="patient-banner__btn"
                                    title="Gọi bệnh nhân vào quầy"
                                    aria-label="Gọi bệnh nhân vào quầy"
                                    disabled={!visit.id}
                                    onClick={() =>
                                        toast.info(
                                            `Mời bệnh nhân ${visit.patientName} đến Quầy 2.`,
                                        )
                                    }
                                >
                                    <Volume2 size={14} aria-hidden="true" />
                                    <span>Gọi vào quầy</span>
                                </button>
                            </div>
                        </div>

                        {!loading && !visit.id && (
                            <p className="his-exam-status" role="status">
                                Chưa chọn lượt khám. Vui lòng chọn bệnh nhân
                                trong màn Khám bệnh để thực hiện thanh toán.
                            </p>
                        )}
                        {visit.incomplete && (
                            <p className="his-exam-status" role="alert">
                                Có mục chưa có giá. Cần cập nhật trước khi quyết
                                toán.
                            </p>
                        )}

                        <div className="kb-card">
                            <div className="his-section-bar">
                                <span className="his-section-bar__title">
                                    CHI TIẾT CHI PHÍ THANH TOÁN
                                </span>
                                <div className="his-section-bar__actions">
                                    {visit.closed ? (
                                        <>
                                            <span className="patient-tag patient-tag--3">
                                                {visit.statusName ??
                                                    'Đã thanh toán'}
                                            </span>
                                            {settlement && (
                                                <button
                                                    type="button"
                                                    className="his-btn"
                                                    disabled={
                                                        loading ||
                                                        saving ||
                                                        cancelling
                                                    }
                                                    onClick={() => {
                                                        setCancelReason('');
                                                        setCancelError('');
                                                        setCancelOpen(true);
                                                    }}
                                                >
                                                    Hủy thanh toán
                                                </button>
                                            )}
                                        </>
                                    ) : (
                                        <>
                                            <select
                                                className="his-select bl-quick-method"
                                                aria-label="Hình thức thanh toán"
                                                value={paymentType}
                                                disabled={
                                                    !visit.id ||
                                                    loading ||
                                                    saving
                                                }
                                                onChange={(event) =>
                                                    setPaymentType(
                                                        event.target.value,
                                                    )
                                                }
                                            >
                                                <option value="TIENMAT">
                                                    Tiền mặt
                                                </option>
                                                <option value="CHUYENKHOAN">
                                                    Chuyển khoản
                                                </option>
                                            </select>
                                            <button
                                                type="button"
                                                className="his-btn his-btn--primary"
                                                disabled={!canPay}
                                                aria-busy={saving}
                                                onClick={() =>
                                                    void handleSaveReceipt()
                                                }
                                            >
                                                {saving && (
                                                    <Spinner aria-hidden="true" />
                                                )}
                                                {saving
                                                    ? 'Đang thanh toán…'
                                                    : 'Thanh toán'}
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>

                            <div
                                className="cost-strip"
                                aria-label="Tổng hợp chi phí thanh toán"
                            >
                                <span className="cost-strip__item">
                                    Tổng tiền DV:
                                    <strong>
                                        {moneyVi.format(Number(visit.total))}
                                    </strong>
                                </span>
                                {cents(visit.advance) > 0 && (
                                    <span className="cost-strip__item">
                                        Tạm ứng:
                                        <strong>
                                            {moneyVi.format(
                                                Number(visit.advance),
                                            )}
                                        </strong>
                                    </span>
                                )}
                                {cents(visit.discount) > 0 && (
                                    <span className="cost-strip__item">
                                        Miễn giảm:
                                        <strong>
                                            {moneyVi.format(
                                                Number(visit.discount),
                                            )}
                                        </strong>
                                    </span>
                                )}
                                {cents(visit.paid) > 0 && (
                                    <span className="cost-strip__item">
                                        Đã thanh toán:
                                        <strong>
                                            {moneyVi.format(Number(visit.paid))}
                                        </strong>
                                    </span>
                                )}
                                <span className="cost-strip__item">
                                    Cần thanh toán:
                                    <strong>
                                        {moneyVi.format(finalPayment)}
                                    </strong>
                                </span>
                            </div>

                            <div className="kb-panel-body">
                                <div
                                    className="his-table-scroll bl-table-scroll"
                                    role="region"
                                    aria-label="Chi tiết chi phí thanh toán"
                                    tabIndex={0}
                                >
                                    <table className="his-table bl-table">
                                        <thead>
                                            <tr>
                                                {billingColumns.map(
                                                    (column) => (
                                                        <th
                                                            key={column.key}
                                                            scope="col"
                                                            className={
                                                                column.className
                                                            }
                                                            style={column.style}
                                                        >
                                                            {column.label}
                                                        </th>
                                                    ),
                                                )}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {!groupedLines.length && (
                                                <tr>
                                                    <td
                                                        colSpan={
                                                            billingColumns.length
                                                        }
                                                        className="his-table-empty"
                                                    >
                                                        {loading
                                                            ? 'Đang tải chi phí…'
                                                            : 'Chưa có chi phí'}
                                                    </td>
                                                </tr>
                                            )}
                                            {[
                                                {
                                                    source: 'Viện phí',
                                                    groups: groupedLines,
                                                },
                                            ]
                                                .filter(
                                                    ({ groups }) =>
                                                        groups.length,
                                                )
                                                .map(({ source, groups }) => {
                                                    const sourceKey = `src:${source}`;
                                                    const sourceCollapsed =
                                                        collapsedKeys.includes(
                                                            sourceKey,
                                                        );
                                                    return (
                                                        <SourceSection
                                                            key={sourceKey}
                                                            source={source}
                                                            groups={groups}
                                                            sourceCollapsed={
                                                                sourceCollapsed
                                                            }
                                                            collapsedKeys={
                                                                collapsedKeys
                                                            }
                                                            onToggle={
                                                                toggleCollapse
                                                            }
                                                        />
                                                    );
                                                })}
                                        </tbody>
                                        {groupedLines.length > 0 && (
                                            <tfoot>
                                                <tr className="rx-table-summary">
                                                    <td
                                                        colSpan={
                                                            billingColumns.length -
                                                            1
                                                        }
                                                        className="bl-summary-label"
                                                    >
                                                        Tổng tiền DV
                                                    </td>
                                                    <td className="is-num bl-summary-value">
                                                        {moneyVi.format(
                                                            Number(visit.total),
                                                        )}
                                                    </td>
                                                </tr>
                                                <tr className="rx-table-summary bl-summary-grand">
                                                    <td
                                                        colSpan={
                                                            billingColumns.length -
                                                            1
                                                        }
                                                        className="bl-summary-label"
                                                    >
                                                        THANH TOÁN
                                                    </td>
                                                    <td className="is-num bl-summary-value">
                                                        {moneyVi.format(
                                                            finalPayment,
                                                        )}
                                                    </td>
                                                </tr>
                                            </tfoot>
                                        )}
                                    </table>
                                </div>
                            </div>

                            <div className="table-footer-bar">
                                <span>{visit.lines.length} mục</span>
                                <span className="bl-footer-total">
                                    Cần thanh toán:{' '}
                                    <strong>
                                        {moneyVi.format(finalPayment)}
                                    </strong>
                                </span>
                            </div>
                        </div>
                    </section>
                </div>
            </div>
        </div>
    );
}

function SourceSection({
    source,
    groups,
    sourceCollapsed,
    collapsedKeys,
    onToggle,
}: {
    source: string;
    groups: [string, BillingLine[]][];
    sourceCollapsed: boolean;
    collapsedKeys: string[];
    onToggle: (key: string) => void;
}) {
    const sourceKey = `src:${source}`;
    let visibleCount = 0;
    return (
        <>
            <tr className="bl-source-row">
                <td colSpan={billingColumns.length}>
                    <button
                        type="button"
                        className="bl-tree-toggle"
                        onClick={() => onToggle(sourceKey)}
                        aria-expanded={!sourceCollapsed}
                    >
                        {sourceCollapsed ? (
                            <ChevronRight size={14} aria-hidden="true" />
                        ) : (
                            <ChevronDown size={14} aria-hidden="true" />
                        )}
                        <span>{source}</span>
                    </button>
                </td>
            </tr>
            {!sourceCollapsed &&
                groups.map(([groupName, lines]) => {
                    const groupKey = `grp:${source}:${groupName}`;
                    const groupCollapsed = collapsedKeys.includes(groupKey);
                    const startIndex = visibleCount;
                    if (!groupCollapsed) visibleCount += lines.length;
                    return (
                        <GroupSection
                            key={groupKey}
                            groupName={groupName}
                            groupKey={groupKey}
                            lines={lines}
                            collapsed={groupCollapsed}
                            onToggle={onToggle}
                            startIndex={startIndex}
                        />
                    );
                })}
        </>
    );
}

function GroupSection({
    groupName,
    groupKey,
    lines,
    collapsed,
    onToggle,
    startIndex,
}: {
    groupName: string;
    groupKey: string;
    lines: BillingLine[];
    collapsed: boolean;
    onToggle: (key: string) => void;
    startIndex: number;
}) {
    return (
        <>
            <tr className="bl-group-row">
                <td colSpan={billingColumns.length}>
                    <button
                        type="button"
                        className="bl-tree-toggle bl-tree-toggle--sub"
                        onClick={() => onToggle(groupKey)}
                        aria-expanded={!collapsed}
                    >
                        {collapsed ? (
                            <ChevronRight size={14} aria-hidden="true" />
                        ) : (
                            <ChevronDown size={14} aria-hidden="true" />
                        )}
                        <span>{groupName}</span>
                    </button>
                </td>
            </tr>
            {!collapsed &&
                lines.map((line, offset) => {
                    const index = startIndex + offset + 1;
                    return (
                        <tr key={line.id}>
                            {billingColumns.map((column) => (
                                <td
                                    key={column.key}
                                    className={column.className}
                                >
                                    {column.render(line, index)}
                                </td>
                            ))}
                        </tr>
                    );
                })}
        </>
    );
}
