import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { examRequest } from '../exam-api';
import type { ExamVisit } from '../exam-api';

type Disposition = 'hen_kham' | 'cap_toa' | 'khac';
type Details = {
    type: Disposition | null;
    date: string | null;
    notes: string | null;
    suggestedNotes: string | null;
    minDate: string;
};

export function VisitDisposition({
    visitId,
    disabled,
    onSaved,
}: {
    visitId?: number;
    disabled: boolean;
    onSaved: (exam: ExamVisit) => void;
}) {
    const [open, setOpen] = useState(false);
    const [details, setDetails] = useState<Details>();
    const [type, setType] = useState<Disposition | ''>('');
    const [date, setDate] = useState('');
    const [notes, setNotes] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const endpoint = `luot-kham/${visitId}/xu-tri`;

    useEffect(() => {
        if (!open || !visitId) return;
        const controller = new AbortController();

        examRequest<Details>(endpoint, { signal: controller.signal })
            .then((data) => {
                if (controller.signal.aborted) return;
                setDetails(data);
                setType(data.type ?? '');
                setDate(data.date ?? '');
                setNotes(
                    data.type === 'hen_kham'
                        ? (data.notes ?? '')
                        : (data.suggestedNotes ?? ''),
                );
            })
            .catch((failure: Error) => {
                if (!controller.signal.aborted) setError(failure.message);
            });

        return () => controller.abort();
    }, [open, visitId, endpoint]);

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        event.stopPropagation();
        if (!details || !type || saving) return;
        setSaving(true);
        setError('');
        const scheduled = type === 'hen_kham';
        const url = `/his/kham-benh/${endpoint}/in-hen-kham`;
        const preview = scheduled ? window.open('about:blank', '_blank') : null;
        if (preview) preview.opener = null;
        try {
            const { exam } = await examRequest<{ exam: ExamVisit }>(endpoint, {
                method: 'PATCH',
                body: JSON.stringify({
                    type,
                    date: scheduled ? date : null,
                    notes: scheduled ? notes : null,
                }),
            });
            if (preview && !preview.closed) preview.location.replace(url);
            toast.success(
                'Đã kết thúc khám.',
                scheduled && (!preview || preview.closed)
                    ? {
                          action: {
                              label: 'Mở phiếu hẹn',
                              onClick: () =>
                                  window.open(url, '_blank', 'noopener'),
                          },
                      }
                    : undefined,
            );
            setOpen(false);
            onSaved(exam);
        } catch (failure) {
            preview?.close();
            setError((failure as Error).message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <>
            <button
                type="button"
                className="his-btn his-btn--primary"
                disabled={disabled || !visitId}
                onClick={() => {
                    setDetails(undefined);
                    setError('');
                    setOpen(true);
                }}
            >
                Xử trí
            </button>
            <Dialog
                open={open}
                onOpenChange={(next) => {
                    if (!saving) setOpen(next);
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Xử trí sau khám</DialogTitle>
                        <DialogDescription>
                            Lưu thông tin khám lâm sàng trước khi kết thúc lượt
                            khám.
                        </DialogDescription>
                    </DialogHeader>
                    {error && (
                        <p className="text-sm text-red-700" role="alert">
                            {error}
                        </p>
                    )}
                    {!details && !error && (
                        <p className="text-sm" role="status">
                            Đang tải thông tin…
                        </p>
                    )}
                    {details && (
                        <form className="grid gap-4" onSubmit={save}>
                            <label className="grid gap-1.5 text-sm font-medium text-[#163344]">
                                <span>Loại xử trí</span>
                                <select
                                    className="his-select"
                                    value={type}
                                    required
                                    disabled={saving}
                                    onChange={(event) => {
                                        setType(
                                            event.target.value as
                                                | Disposition
                                                | '',
                                        );
                                    }}
                                >
                                    <option value="">Chọn cách xử trí</option>
                                    <option value="hen_kham">Hẹn khám</option>
                                    <option value="cap_toa">
                                        Cấp toa cho về
                                    </option>
                                    <option value="khac">Khác</option>
                                </select>
                            </label>
                            {type === 'hen_kham' && (
                                <>
                                    <label className="grid gap-1.5 text-sm font-medium text-[#163344]">
                                        <span>Ngày hẹn khám</span>
                                        <input
                                            className="his-input"
                                            type="date"
                                            required
                                            min={details.minDate}
                                            value={date}
                                            disabled={saving}
                                            onChange={(event) => {
                                                setDate(event.target.value);
                                            }}
                                        />
                                    </label>
                                    <label className="grid gap-1.5 text-sm font-medium text-[#163344]">
                                        <span>Lời dặn</span>
                                        <textarea
                                            className="his-textarea"
                                            rows={4}
                                            maxLength={4000}
                                            value={notes}
                                            disabled={saving}
                                            onChange={(event) => {
                                                setNotes(event.target.value);
                                            }}
                                        />
                                    </label>
                                </>
                            )}
                            <DialogFooter>
                                <button
                                    type="button"
                                    className="his-btn"
                                    disabled={saving}
                                    onClick={() => setOpen(false)}
                                >
                                    Đóng
                                </button>
                                <button
                                    type="submit"
                                    className="his-btn his-btn--primary"
                                    disabled={saving || !type}
                                >
                                    {saving
                                        ? 'Đang lưu…'
                                        : type === 'hen_kham'
                                          ? 'Lưu và in phiếu hẹn'
                                          : 'Lưu xử trí'}
                                </button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
