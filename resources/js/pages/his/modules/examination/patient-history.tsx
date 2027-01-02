import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { examDateFormat, examHistoryDetailUrl, examRequest } from './exam-api';
import type { ExamVisit } from './exam-api';
import type { ExamPatient } from './patient';

type HistoryPage = {
    data: ExamVisit[];
    current_page: number;
    last_page: number;
};

export function PatientHistory({ patient }: { patient: ExamPatient }) {
    const [open, setOpen] = useState(false);
    const [page, setPage] = useState(1);
    const [result, setResult] = useState<HistoryPage>();
    const [error, setError] = useState('');
    const [attempt, setAttempt] = useState(0);
    const patientId = patient.id;

    useEffect(() => {
        if (!open || patientId === null) return;
        const request = new AbortController();

        examRequest<HistoryPage>(
            `benh-nhan/${patientId}/lich-su?page=${page}`,
            { signal: request.signal },
        )
            .then((history) => {
                if (!request.signal.aborted) setResult(history);
            })
            .catch((failure: Error) => {
                if (!request.signal.aborted) setError(failure.message);
            });

        return () => request.abort();
    }, [open, patientId, page, attempt]);

    function goTo(nextPage: number) {
        setResult(undefined);
        setError('');
        setPage(nextPage);
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(visible) => {
                if (visible) goTo(1);
                setOpen(visible);
            }}
        >
            <DialogTrigger asChild>
                <button
                    type="button"
                    className="patient-banner__btn"
                    disabled={patient.id === null}
                >
                    <History size={14} aria-hidden="true" /> Lịch sử khám
                </button>
            </DialogTrigger>
            <DialogContent className="max-h-[85vh] overflow-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Lịch sử khám</DialogTitle>
                    <DialogDescription>
                        {patient.code} · {patient.name}
                    </DialogDescription>
                </DialogHeader>
                {error ? (
                    <div className="grid gap-3">
                        <p className="text-sm text-red-700" role="alert">
                            {error}
                        </p>
                        <div>
                            <button
                                type="button"
                                className="his-btn his-btn--sm"
                                onClick={() => {
                                    setError('');
                                    setAttempt((current) => current + 1);
                                }}
                            >
                                Thử lại
                            </button>
                        </div>
                    </div>
                ) : !result ? (
                    <p
                        className="py-4 text-center text-sm text-[#456170]"
                        role="status"
                    >
                        Đang tải lịch sử khám…
                    </p>
                ) : result.data.length === 0 ? (
                    <p className="py-4 text-center text-sm text-[#456170]">
                        Chưa có lượt khám nào.
                    </p>
                ) : (
                    <>
                        <div className="overflow-x-auto rounded-md border border-slate-200">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-slate-200 bg-[#e8eef5] text-[#004f9e]">
                                        <th
                                            scope="col"
                                            className="px-3 py-2 font-semibold"
                                        >
                                            Mã lượt khám
                                        </th>
                                        <th
                                            scope="col"
                                            className="px-3 py-2 font-semibold"
                                        >
                                            Mã BA
                                        </th>
                                        <th
                                            scope="col"
                                            className="px-3 py-2 font-semibold"
                                        >
                                            Thời điểm khám
                                        </th>
                                        <th
                                            scope="col"
                                            className="px-3 py-2 font-semibold"
                                        >
                                            Xử trí
                                        </th>
                                        <th
                                            scope="col"
                                            className="px-3 py-2 font-semibold"
                                        >
                                            Trạng thái
                                        </th>
                                        <th
                                            scope="col"
                                            className="px-3 py-2 font-semibold"
                                        >
                                            Thao tác
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {result.data.map(
                                        ({
                                            id,
                                            startedAt,
                                            statusName,
                                            medicalRecordCode,
                                            disposition,
                                        }) => (
                                            <tr
                                                className="border-b border-slate-100 hover:bg-[#f5faff]"
                                                key={id}
                                            >
                                                <td className="px-3 py-2">
                                                    {id}
                                                </td>
                                                <td className="px-3 py-2">
                                                    {medicalRecordCode ?? '—'}
                                                </td>
                                                <td className="px-3 py-2 whitespace-nowrap">
                                                    {examDateFormat.format(
                                                        new Date(startedAt),
                                                    )}
                                                </td>
                                                <td className="px-3 py-2">
                                                    {disposition ?? '—'}
                                                </td>
                                                <td className="px-3 py-2">
                                                    {statusName ?? '—'}
                                                </td>
                                                <td className="px-3 py-2">
                                                    {patientId !== null && (
                                                        <a
                                                            className="his-btn his-btn--sm"
                                                            href={examHistoryDetailUrl(
                                                                patientId,
                                                                id,
                                                            )}
                                                            target="_blank"
                                                            rel="noopener"
                                                        >
                                                            Xem chi tiết
                                                            <span className="sr-only">
                                                                {' '}
                                                                (mở trong tab
                                                                mới)
                                                            </span>
                                                        </a>
                                                    )}
                                                </td>
                                            </tr>
                                        ),
                                    )}
                                </tbody>
                            </table>
                        </div>
                        {result.last_page > 1 && (
                            <div className="flex items-center justify-between gap-3 border-t border-slate-200/80 pt-3 text-sm">
                                <button
                                    className="his-btn his-btn--sm"
                                    type="button"
                                    disabled={page <= 1}
                                    onClick={() => goTo(page - 1)}
                                >
                                    Trang trước
                                </button>
                                <span className="text-[#456170]">
                                    Trang {page}/{result.last_page}
                                </span>
                                <button
                                    className="his-btn his-btn--sm"
                                    type="button"
                                    disabled={page >= result.last_page}
                                    onClick={() => goTo(page + 1)}
                                >
                                    Trang sau
                                </button>
                            </div>
                        )}
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
