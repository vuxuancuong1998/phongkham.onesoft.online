import { useEffect, useRef, useState } from 'react';
import { examRequest } from './exam-api';
import type { ClinicalFields, ExamVisit, IcdEntry } from './exam-api';

export type OrderType = 'dich_vu' | 'thuoc';
export type ServiceCatalogRow = {
    id: number;
    madichvu: string;
    tendichvu: string;
    gia: string | number;
    tennhom: string;
};
export type DrugCatalogRow = {
    id: number;
    mathuoc: string;
    tenthuoc: string;
    donvi: string;
    duongdung: string | null;
    cachdung: string | null;
    gia_ban: string | number | null;
};
export type ServiceDraft = {
    dichvu_id: number;
    soluong: string;
    ghichu: string;
    loaimau: string;
    phongthuchien: string;
    vitri_pttt: string;
};
export type DrugDraft = {
    thuoc_id: number | null;
    tenthuoc?: string;
    donvi?: string;
    dongia?: string;
    duongdung: string;
    songay: string;
    lieusang: string;
    lieutrua: string;
    lieuchieu: string;
    lieutoi: string;
    soluong: string;
    lieudung: string;
    cachdung: string;
    ghichu: string;
};
type OrderBase = {
    id: number;
    code: string;
    createdAt: string;
    creator: string;
    loidan: string | null;
    thoigianhen: string | null;
    songayhen: number | null;
};
export type ServiceOrder = OrderBase & {
    type: 'dich_vu';
    rows: (ServiceDraft & {
        id: number;
        madichvu: string;
        tendichvu: string;
        dongia: string;
        thanhtien: string;
    })[];
};
export type DrugOrder = OrderBase & {
    type: 'thuoc';
    rows: (Omit<DrugDraft, 'dongia'> & {
        id: number;
        mathuoc: string;
        tenthuoc: string;
        donvi: string;
        dongia: string | null;
        thanhtien: string | null;
    })[];
};
export type OrderContext = {
    exam: ExamVisit;
    doctor: string | null;
    fields: ClinicalFields;
    primary: IcdEntry | null;
    secondary: IcdEntry[];
    orders: (ServiceOrder | DrugOrder)[];
    serviceCatalog: ServiceCatalogRow[];
    drugCatalog: DrugCatalogRow[];
    remainingDrugs: {
        id: number;
        code: string;
        name: string;
        orderCode: string;
        issuedDate: string;
        daysLeft: number;
    }[];
    manualPrescription: boolean;
    templates: ({ id: number; name: string } & (
        | { type: 'dich_vu'; rows: ServiceDraft[] }
        | { type: 'thuoc'; rows: DrugDraft[] }
    ))[];
    total: string | null;
    totalIncomplete: boolean;
    costs: { examFee: string | null; services: string; drugs: string };
};

export const showAmount = (amount: string | number | null | undefined) =>
    amount == null
        ? '—'
        : `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(Number(amount))}đ`;

export const orderSearchText = (value: string) =>
    value
        .toLocaleLowerCase('vi')
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .replaceAll('đ', 'd')
        .trim();

export const diagnosisText = (entry?: IcdEntry | null) =>
    entry ? `${entry.code} — ${entry.name}` : '';

export function useExamOrders(visitId: number | undefined) {
    const [data, setData] = useState<OrderContext>();
    const [revision, setRevision] = useState(0);
    const [error, setError] = useState('');
    const pending = useRef(new Map<string, string>());
    const reload = () => setRevision((current) => current + 1);

    useEffect(() => {
        if (!visitId) return;
        const request = new AbortController();
        examRequest<OrderContext>(`luot-kham/${visitId}/chi-dinh`, {
            signal: request.signal,
        })
            .then((result) => {
                if (request.signal.aborted) return;
                setData(result);
                setError('');
            })
            .catch((failure: Error) => {
                if (!request.signal.aborted) setError(failure.message);
            });
        return () => request.abort();
    }, [visitId, revision]);

    async function save(
        type: OrderType,
        payload: object,
        templateName?: string,
        orderId?: number,
    ) {
        if (!visitId) throw new Error('Cần lưu hồ sơ trước khi chỉ định.');
        if (orderId !== undefined && !templateName) {
            await examRequest(
                `luot-kham/${visitId}/chi-dinh/${type}/${orderId}`,
                {
                    method: 'PATCH',
                    body: JSON.stringify(payload),
                },
            );
            reload();
            return orderId;
        }
        const signature = `${visitId}/${type}/${JSON.stringify(payload)}`;
        const key = pending.current.get(signature) ?? crypto.randomUUID();
        if (!templateName) pending.current.set(signature, key);
        const result = await examRequest<{ id?: number }>(
            `luot-kham/${visitId}/${templateName ? 'mau-chi-dinh' : 'chi-dinh'}/${type}`,
            {
                method: 'POST',
                body: JSON.stringify({
                    ...payload,
                    ...(templateName
                        ? { name: templateName }
                        : { requestKey: key }),
                }),
            },
        );
        pending.current.delete(signature);
        reload();
        return result.id;
    }

    return {
        data: visitId && data?.exam.id === visitId ? data : undefined,
        error: visitId ? error : '',
        save,
        reload,
    };
}

export function orderPrintUrl(
    visitId: number,
    type: OrderType,
    orderId: number,
) {
    return `/his/kham-benh/luot-kham/${visitId}/chi-dinh/${type}/${orderId}/in`;
}

export type OrderUi = {
    data?: OrderContext;
    editable: boolean;
    reload: () => void;
    notify: (message: string, error?: boolean) => void;
    save: (
        type: OrderType,
        payload: object,
        templateName?: string,
        orderId?: number,
        print?: boolean,
    ) => Promise<void>;
};
