import { router, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { toast } from 'sonner';
import { Spinner } from '@/components/ui/spinner';
import { activeVisitKey } from '@/lib/his-active-visit';
import { thanhToan } from '@/routes/his';
import type { Auth } from '@/types/auth';
import { DiagnosisChips } from './examination/diagnosis-chips';
import { ExamTabbar, getExamTab } from './examination/exam-tabbar';
import type { ExamTab } from './examination/exam-tabbar';
import { emptyPatient } from './examination/patient';
import type { ExamPatient } from './examination/patient';
import { PatientDetails } from './examination/patient-details';
import { PatientBanner } from './examination/patient-banner';
import { PatientList } from './examination/patient-list';
import { PatientSearch } from './examination/patient-search';
import { ClinicalExam } from './examination/source/clinical-exam';
import { PrescriptionOrders } from './examination/source/prescription-orders';
import { SourceServiceOrders } from './examination/source/service-orders';
import { SourceVisitSummary } from './examination/source/visit-summary';
import { SummaryClinical } from './examination/source/summary-clinical';
import { SummaryFees } from './examination/source/summary-fees';
import { SummaryMedication } from './examination/source/summary-medication';
import { examRequest } from './examination/exam-api';
import type {
    ClinicalFields,
    ExamFee,
    ExamVisit,
    IcdEntry,
    PatientRecord,
} from './examination/exam-api';
import {
    diagnosisText,
    orderPrintUrl,
    useExamOrders,
} from './examination/exam-orders';
import type {
    DrugOrder,
    OrderUi,
    ServiceOrder,
} from './examination/exam-orders';
import '../../../../css/his-examination.css';

const initiallyCollapsed = [
    'kq-mat',
    'kq-rhm',
    'kq-tmh',
    'kq-thai',
    'kq-ravien',
];

export function Examination() {
    const { auth, adminClinic } = usePage<{
        auth: Auth;
        adminClinic?: { id: number } | null;
    }>().props;
    const clinicId = adminClinic?.id;
    const userId = auth.user.id;
    const [patient, setPatient] = useState(emptyPatient);
    const [requestKey, setRequestKey] = useState<string>(() =>
        crypto.randomUUID(),
    );
    const [formVersion, setFormVersion] = useState(0);
    const [fields, setFields] = useState<ClinicalFields>({});
    const [visit, setVisit] = useState<ExamVisit>();
    const [otherClinician, setOtherClinician] = useState(false);
    const readOnly = otherClinician || visit?.closed === true;
    const [busy, setBusy] = useState(false);
    const [busyLabel, setBusyLabel] = useState('');
    const [error, setError] = useState('');
    const [activeTab, setActiveTab] = useState<ExamTab>(() =>
        getExamTab(new URLSearchParams(window.location.search).get('tab')),
    );
    const [serviceTab, setServiceTab] = useState('dang-cd');
    const [editingOrder, setEditingOrder] = useState<{
        order: ServiceOrder | DrugOrder;
        version: number;
    }>();
    const [summaryTab, setSummaryTab] = useState('kham-tong-hop');
    const [collapsed, setCollapsed] = useState(initiallyCollapsed);
    const [primary, setPrimary] = useState<IcdEntry>();
    const [secondary, setSecondary] = useState<IcdEntry[]>([]);
    const [status, setStatus] = useState('');
    const pendingVisitKeys = useRef(new Map<number, string>());
    const [examFees, setExamFees] = useState<ExamFee[]>();
    const orderSession = useExamOrders(visit?.id);
    const services =
        orderSession.data?.orders.filter(
            (order): order is ServiceOrder => order.type === 'dich_vu',
        ) ?? [];
    const prescriptions =
        orderSession.data?.orders.filter(
            (order): order is DrugOrder => order.type === 'thuoc',
        ) ?? [];

    useEffect(() => {
        const request = new AbortController();
        examRequest<ExamFee[]>('cong-kham', { signal: request.signal })
            .then((fees) => {
                if (!request.signal.aborted) setExamFees(fees);
            })
            .catch((failure: Error) => {
                if (request.signal.aborted) return;
                setExamFees([]);
                setError(failure.message);
            });
        return () => request.abort();
    }, []);
    const orderUi: OrderUi = {
        data: orderSession.data,
        editable: Boolean(visit) && !readOnly && !busy,
        reload: orderSession.reload,
        notify: (message, failed) => {
            setError(failed ? message : '');
            setStatus(failed ? '' : message);
            if (failed) {
                toast.error(message);
            } else {
                toast.success(message);
            }
        },
        save: async (type, payload, templateName, orderId, print) => {
            const preview = print ? window.open('about:blank', '_blank') : null;
            if (preview) preview.opener = null;
            setBusy(true);
            setBusyLabel(
                type === 'thuoc'
                    ? 'Đang lưu chỉ định thuốc, vật tư…'
                    : 'Đang lưu chỉ định dịch vụ…',
            );
            setError('');
            setStatus('');
            try {
                const savedId = await orderSession.save(
                    type,
                    payload,
                    templateName,
                    orderId,
                );
                if (preview && visit && savedId) {
                    preview.location.replace(
                        orderPrintUrl(visit.id, type, savedId),
                    );
                } else if (print) {
                    preview?.close();
                    toast.info(
                        'Có thể mở lại bản in từ tab Kết quả khám tổng hợp.',
                    );
                }
            } catch (failure) {
                preview?.close();
                throw failure;
            } finally {
                setBusy(false);
                setBusyLabel('');
            }
        },
    };

    const chips = (
        <DiagnosisChips
            items={secondary.map(({ code, name }) => `${code} - ${name}`)}
            onRemove={
                readOnly
                    ? undefined
                    : (index) => {
                          setSecondary((current) =>
                              current.filter(
                                  (_, position) => position !== index,
                              ),
                          );
                      }
            }
        />
    );

    const selectVisit = useCallback(
        (exam: ExamVisit | undefined) => {
            setVisit(exam);
            const key = activeVisitKey(userId, clinicId);
            if (exam) {
                sessionStorage.setItem(key, String(exam.id));
            } else {
                sessionStorage.removeItem(key);
            }
        },
        [userId, clinicId],
    );

    const openExam = useCallback(
        (
            selected: ExamPatient,
            record?: PatientRecord,
            tab: ExamTab = 'kham-lamsan',
        ) => {
            setPatient({
                ...selected,
                weight: String(record?.fields.weight ?? ''),
            });
            setRequestKey(record?.requestKey ?? crypto.randomUUID());
            setFormVersion((current) => current + 1);
            setFields(record?.fields ?? {});
            selectVisit(record?.exam ?? undefined);
            setOtherClinician(Boolean(record?.exam && !record.requestKey));
            setEditingOrder(undefined);
            setServiceTab('dang-cd');
            setSummaryTab('kham-tong-hop');
            setCollapsed(initiallyCollapsed);
            setPrimary(record?.primary ?? undefined);
            setSecondary(record?.secondary ?? []);
            setActiveTab(tab);
            setStatus('');
            setError('');
        },
        [selectVisit],
    );

    useEffect(() => {
        const activeVisitId = Number(
            sessionStorage.getItem(activeVisitKey(userId, clinicId)),
        );
        if (!Number.isSafeInteger(activeVisitId) || activeVisitId < 1) return;

        const controller = new AbortController();
        const tab = getExamTab(
            new URLSearchParams(window.location.search).get('tab'),
        );
        setBusy(true);
        setBusyLabel('Đang tải lại lượt khám đang mở…');
        examRequest<PatientRecord>(`luot-kham/${activeVisitId}/ho-so`, {
            signal: controller.signal,
        })
            .then((record) => {
                if (!controller.signal.aborted)
                    openExam(record.patient, record, tab);
            })
            .catch((failure: Error) => {
                if (!controller.signal.aborted) setError(failure.message);
            })
            .finally(() => {
                if (controller.signal.aborted) return;
                setBusy(false);
                setBusyLabel('');
            });

        return () => controller.abort();
    }, [userId, clinicId, openExam]);

    async function selectPatient(selected: ExamPatient) {
        if (busy) return;
        if (selected.id === null) {
            openExam(selected);
            return;
        }
        setBusy(true);
        setBusyLabel('Đang tải hồ sơ bệnh nhân…');
        setError('');
        setStatus('');
        const query = selected.examId ? `?luot_kham_id=${selected.examId}` : '';
        try {
            const record = await examRequest<PatientRecord>(
                `benh-nhan/${selected.id}/ho-so-kham${query}`,
            );
            openExam(record.patient, record);
        } catch (failure) {
            const message = (failure as Error).message;
            setError(message);
            toast.error(message);
        } finally {
            setBusy(false);
            setBusyLabel('');
        }
    }

    async function savePatient(
        updated: ExamPatient,
        congKhamId: number | null,
    ) {
        if (busy || readOnly) return;
        setBusy(true);
        setBusyLabel('Đang lưu hồ sơ bệnh nhân…');
        setError('');
        setStatus('');
        try {
            const result = await examRequest<{
                patient: ExamPatient;
                exam: ExamVisit;
            }>('luot-kham', {
                method: 'POST',
                body: JSON.stringify({ ...updated, requestKey, congKhamId }),
            });
            setPatient({ ...result.patient, weight: updated.weight });
            selectVisit(result.exam);
            orderSession.reload();
            const message = 'Đã lưu hồ sơ bệnh nhân và thời điểm khám.';
            setStatus(message);
            toast.success(message);
        } catch (failure) {
            const message = (failure as Error).message;
            setError(message);
            toast.error(message);
        } finally {
            setBusy(false);
            setBusyLabel('');
        }
    }

    async function startNewVisit() {
        if (busy || patient.id === null) return;
        const patientId = patient.id;
        const key =
            pendingVisitKeys.current.get(patientId) ?? crypto.randomUUID();
        pendingVisitKeys.current.set(patientId, key);
        setBusy(true);
        setBusyLabel('Đang tạo lượt khám mới…');
        setError('');
        setStatus('');
        try {
            const result = await examRequest<{
                patient: ExamPatient;
                exam: ExamVisit;
            }>(`benh-nhan/${patientId}/luot-kham`, {
                method: 'POST',
                body: JSON.stringify({ requestKey: key }),
            });
            pendingVisitKeys.current.delete(patientId);
            openExam(result.patient, {
                ...result,
                requestKey: key,
                fields: {},
                primary: null,
                secondary: [],
            });
            const message = 'Đã tạo lượt khám và đợt điều trị mới.';
            setStatus(message);
            toast.success(message);
        } catch (failure) {
            const message = (failure as Error).message;
            setError(message);
            toast.error(message);
        } finally {
            setBusy(false);
            setBusyLabel('');
        }
    }

    async function saveClinical(fields: Record<string, FormDataEntryValue>) {
        if (!visit || busy || readOnly) return;
        setBusy(true);
        setBusyLabel('Đang lưu thông tin khám lâm sàng…');
        setError('');
        setStatus('');
        try {
            const updated = await examRequest<ExamVisit>(
                `luot-kham/${visit.id}`,
                {
                    method: 'PATCH',
                    body: JSON.stringify({
                        ...fields,
                        primary_icd_id: primary?.id ?? null,
                        secondary_icd_ids: secondary.map(({ id }) => id),
                    }),
                },
            );
            setVisit(updated);
            orderSession.reload();
            const message = 'Đã lưu thông tin khám lâm sàng.';
            setStatus(message);
            toast.success(message);
        } catch (failure) {
            const message = (failure as Error).message;
            setError(message);
            toast.error(message);
        } finally {
            setBusy(false);
            setBusyLabel('');
        }
    }

    function goToPayment(exam: ExamVisit) {
        selectVisit(exam);
        router.visit(thanhToan.url());
    }

    async function reopenVisit() {
        if (!visit?.closed || otherClinician || busy) return;
        setBusy(true);
        setBusyLabel('Đang mở lại bệnh án…');
        setError('');
        try {
            const { exam } = await examRequest<{ exam: ExamVisit }>(
                `luot-kham/${visit.id}/xu-tri/mo-lai`,
                { method: 'PATCH' },
            );
            selectVisit(exam);
            orderSession.reload();
            toast.success('Đã mở lại bệnh án.');
        } catch (failure) {
            const message = (failure as Error).message;
            setError(message);
            toast.error(message);
        } finally {
            setBusy(false);
            setBusyLabel('');
        }
    }

    function editOrder(order: ServiceOrder | DrugOrder) {
        if (!orderUi.editable) return;
        setEditingOrder((current) => ({
            order,
            version: (current?.version ?? 0) + 1,
        }));
        setStatus('');
        setError('');
        setActiveTab(
            order.type === 'thuoc' ? 'chidinh-thuoc-vt' : 'chidinh-dv',
        );
        if (order.type === 'dich_vu') setServiceTab('dang-cd');
    }

    function finishOrderEdit() {
        setEditingOrder(undefined);
        setActiveTab('ket-qua');
    }

    const editingService =
        editingOrder?.order.type === 'dich_vu' ? editingOrder : undefined;
    const editingDrug =
        editingOrder?.order.type === 'thuoc' ? editingOrder : undefined;

    function handleAction(event: MouseEvent<HTMLDivElement>) {
        if (!(event.target instanceof Element)) return;
        const action = event.target.closest<HTMLElement>(
            '[data-dv-subtab], [data-kq-subtab], [data-collapse-target], [data-kb-toast]',
        );
        if (!action || !event.currentTarget.contains(action)) return;

        const { dvSubtab, kqSubtab, collapseTarget } = action.dataset;
        if (dvSubtab) {
            setServiceTab(dvSubtab);
        } else if (kqSubtab) {
            setSummaryTab(kqSubtab);
        } else if (collapseTarget) {
            setCollapsed((current) =>
                current.includes(collapseTarget)
                    ? current.filter((id) => id !== collapseTarget)
                    : [...current, collapseTarget],
            );
        } else {
            setStatus(
                'Thao tác này chưa kết nối với nghiệp vụ Laravel. Dữ liệu mẫu chưa được lưu.',
            );
        }
    }

    return (
        <div className="his-exam-source" onClick={handleAction}>
            <div className="kb-workspace" aria-busy={busy}>
                <ExamTabbar
                    active={activeTab}
                    onSelect={(tab) => {
                        setActiveTab(tab);
                        setStatus('');
                    }}
                    onPayment={
                        visit && !busy ? () => goToPayment(visit) : undefined
                    }
                >
                    <PatientSearch onSelect={selectPatient} disabled={busy} />
                </ExamTabbar>
                {busy && (
                    <div
                        className="his-processing-bar"
                        role="status"
                        aria-live="polite"
                    >
                        <Spinner aria-hidden="true" />
                        <span>{busyLabel || 'Đang xử lý dữ liệu…'}</span>
                    </div>
                )}
                {(error || orderSession.error) && (
                    <p className="his-exam-status" role="alert">
                        {error || orderSession.error}
                    </p>
                )}
                <div className="kb-layout">
                    {activeTab === 'danh-sach-benh-nhan' && (
                        <PatientList onSelect={selectPatient} disabled={busy} />
                    )}
                    <section
                        key={formVersion}
                        className="kb-content"
                        aria-label="Hồ sơ khám bệnh"
                        hidden={activeTab === 'danh-sach-benh-nhan'}
                    >
                        <PatientBanner
                            patient={patient}
                            visit={visit}
                            total={orderSession.data?.total}
                            totalIncomplete={orderSession.data?.totalIncomplete}
                            costs={orderSession.data?.costs}
                        />
                        {status && (
                            <p className="his-exam-status" role="status">
                                {status}
                            </p>
                        )}
                        <div hidden={activeTab !== 'kham-lamsan'}>
                            {otherClinician && (
                                <p className="his-exam-status">
                                    Lượt khám do tài khoản khác lập. Bạn có thể
                                    xem hồ sơ hoặc tạo lượt mới.
                                </p>
                            )}
                            {visit?.closed && (
                                <p className="his-exam-status">
                                    Lượt khám đã kết thúc. Mở lại bệnh án để
                                    chỉnh sửa.
                                </p>
                            )}
                            <PatientDetails
                                patient={patient}
                                visit={visit}
                                examFees={examFees}
                                onSave={savePatient}
                                onNew={() => openExam(emptyPatient())}
                                onNewVisit={visit ? startNewVisit : undefined}
                                busy={busy}
                                readOnly={readOnly}
                            />
                            <ClinicalExam
                                fields={fields}
                                readOnly={readOnly}
                                diagnoses={chips}
                                primary={primary}
                                secondary={secondary}
                                onPrimary={setPrimary}
                                onSecondary={(entry) =>
                                    setSecondary((current) => [
                                        ...current,
                                        entry,
                                    ])
                                }
                                collapsed={collapsed}
                                weight={patient.weight}
                                onWeightChange={(weight) =>
                                    setPatient((current) => ({
                                        ...current,
                                        weight,
                                    }))
                                }
                                visit={visit}
                                busy={busy}
                                onSave={saveClinical}
                                onProcessed={goToPayment}
                                onReopen={
                                    visit?.closed && !otherClinician
                                        ? reopenVisit
                                        : undefined
                                }
                            />
                        </div>
                        <div hidden={activeTab !== 'chidinh-dv'}>
                            <SourceServiceOrders
                                key={editingService?.version ?? 'new'}
                                {...orderUi}
                                subTab={serviceTab}
                                editing={
                                    editingService?.order.type === 'dich_vu'
                                        ? editingService.order
                                        : undefined
                                }
                                onAdd={() => setServiceTab('dang-cd')}
                                onCancel={finishOrderEdit}
                                onSaved={
                                    editingService
                                        ? finishOrderEdit
                                        : () => setServiceTab('da-cd')
                                }
                            />
                        </div>
                        <div hidden={activeTab !== 'chidinh-thuoc-vt'}>
                            <PrescriptionOrders
                                key={editingDrug?.version ?? 'new'}
                                {...orderUi}
                                editing={
                                    editingDrug?.order.type === 'thuoc'
                                        ? editingDrug.order
                                        : undefined
                                }
                                onCancel={finishOrderEdit}
                                onUpdated={finishOrderEdit}
                            />
                        </div>
                        <div hidden={activeTab !== 'ket-qua'}>
                            <SourceVisitSummary
                                subTab={summaryTab}
                                serviceCount={
                                    services.reduce(
                                        (sum, order) => sum + order.rows.length,
                                        0,
                                    ) + (visit?.examFee ? 1 : 0)
                                }
                                drugCount={prescriptions.length}
                                body={
                                    summaryTab === 'cong-kham' ? (
                                        <SummaryFees
                                            orders={services}
                                            visit={visit}
                                            doctor={orderSession.data?.doctor}
                                            onEdit={
                                                orderUi.editable
                                                    ? editOrder
                                                    : undefined
                                            }
                                        />
                                    ) : summaryTab === 'thuoc' ? (
                                        <SummaryMedication
                                            orders={prescriptions}
                                            visitId={visit?.id}
                                            onEdit={
                                                orderUi.editable
                                                    ? editOrder
                                                    : undefined
                                            }
                                        />
                                    ) : (
                                        <SummaryClinical
                                            collapsed={collapsed}
                                            data={orderSession.data}
                                            readOnlyDiagnoses={
                                                <DiagnosisChips
                                                    items={(
                                                        orderSession.data
                                                            ?.secondary ?? []
                                                    ).map(diagnosisText)}
                                                />
                                            }
                                        />
                                    )
                                }
                            />
                        </div>
                    </section>
                </div>
            </div>
        </div>
    );
}
