import { hisRequest } from '@/lib/his-request';
import type { ExamPatient } from './patient';

export type IcdEntry = { id: number; code: string; name: string };
export type ExamFee = { id: number; tendichvu: string; gia: string | number };
export type ExamVisit = {
    id: number;
    startedAt: string;
    statusId: number;
    closed: boolean;
    statusName: string | null;
    disposition?: string | null;
    appointmentDate?: string | null;
    appointmentNotes?: string | null;
    medicalRecordCode: string | null;
    examFee: ExamFee | null;
};
export type ClinicalFields = Record<string, string | number | null>;
export type PatientRecord = {
    patient: ExamPatient;
    exam: ExamVisit | null;
    requestKey: string | null;
    fields: ClinicalFields;
    primary: IcdEntry | null;
    secondary: IcdEntry[];
};

export const examDateFormat = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    dateStyle: 'short',
    timeStyle: 'short',
});

export function examHistoryDetailUrl(patientId: number, visitId: number) {
    return `/his/kham-benh/benh-nhan/${patientId}/lich-su/${visitId}`;
}

export function examRequest<T>(
    path: string,
    options: RequestInit = {},
): Promise<T> {
    return hisRequest<T>(`/his/kham-benh/${path}`, options);
}
