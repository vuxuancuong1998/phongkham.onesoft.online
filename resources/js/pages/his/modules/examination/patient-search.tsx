import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import type { ExamPatient } from './patient';
import { examRequest } from './exam-api';

export function PatientSearch({
    onSelect,
    disabled,
}: {
    onSelect: (patient: ExamPatient) => void;
    disabled: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [name, setName] = useState('');
    const [address, setAddress] = useState('');
    const [weight, setWeight] = useState('');
    const [matches, setMatches] = useState<ExamPatient[]>([]);
    const [message, setMessage] = useState('');
    const [searching, setSearching] = useState(false);
    const pending = useRef<AbortController | null>(null);
    useEffect(() => () => pending.current?.abort(), []);

    async function search(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const criteria = {
            name: name.trim(),
            address: address.trim(),
            weight: weight.trim().replace(',', '.'),
        };
        if (!Object.values(criteria).some(Boolean)) {
            setMessage('Nhập ít nhất một tiêu chí tìm kiếm.');
            return;
        }

        pending.current?.abort();
        const request = new AbortController();
        pending.current = request;
        setSearching(true);
        setMatches([]);
        setMessage('');
        try {
            const rows = await examRequest<ExamPatient[]>('tim-benh-nhan', {
                method: 'POST',
                body: JSON.stringify(criteria),
                signal: request.signal,
            });
            if (request.signal.aborted) return;
            setMatches(rows);
            if (!rows.length) setMessage('Không tìm thấy bệnh nhân phù hợp.');
        } catch (error) {
            if (!request.signal.aborted) setMessage((error as Error).message);
        } finally {
            if (!request.signal.aborted) setSearching(false);
        }
    }

    function changeOpen(visible: boolean) {
        setOpen(visible);
        if (!visible) {
            pending.current?.abort();
            setName('');
            setAddress('');
            setWeight('');
            setMatches([]);
            setMessage('');
            setSearching(false);
        }
    }

    return (
        <Dialog open={open} onOpenChange={changeOpen}>
            <DialogTrigger asChild>
                <button
                    type="button"
                    className="his-btn his-btn--primary"
                    disabled={disabled}
                >
                    Tìm bệnh nhân
                </button>
            </DialogTrigger>
            <DialogContent className="max-h-[85vh] overflow-auto sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Tìm bệnh nhân</DialogTitle>
                    <DialogDescription>
                        Tìm theo tên, địa chỉ hoặc cân nặng. Kết quả khớp ít
                        nhất một tiêu chí đã nhập.
                    </DialogDescription>
                </DialogHeader>
                <form className="grid gap-3 sm:grid-cols-3" onSubmit={search}>
                    <label className="grid gap-1.5 text-sm font-medium text-[#163344]">
                        Tên bệnh nhân
                        <Input
                            type="search"
                            maxLength={150}
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                        />
                    </label>
                    <label className="grid gap-1.5 text-sm font-medium text-[#163344]">
                        Địa chỉ
                        <Input
                            type="search"
                            maxLength={255}
                            value={address}
                            onChange={(event) => setAddress(event.target.value)}
                        />
                    </label>
                    <label className="grid gap-1.5 text-sm font-medium text-[#163344]">
                        Cân nặng (kg)
                        <Input
                            inputMode="decimal"
                            value={weight}
                            onChange={(event) => setWeight(event.target.value)}
                        />
                    </label>
                    <button
                        type="submit"
                        className="his-btn his-btn--primary sm:col-span-3"
                        disabled={searching}
                        aria-busy={searching}
                    >
                        {searching && <Spinner aria-hidden="true" />}
                        <span>{searching ? 'Đang tìm…' : 'Tìm kiếm'}</span>
                    </button>
                </form>
                <div className="overflow-x-auto rounded-md border border-slate-200">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr className="border-b border-slate-200 bg-[#e8eef5] text-[#004f9e]">
                                <th
                                    scope="col"
                                    className="px-3 py-2 font-semibold"
                                >
                                    Mã bệnh nhân
                                </th>
                                <th
                                    scope="col"
                                    className="px-3 py-2 font-semibold"
                                >
                                    Tên bệnh nhân
                                </th>
                                <th
                                    scope="col"
                                    className="px-3 py-2 font-semibold"
                                >
                                    Địa chỉ
                                </th>
                                <th
                                    scope="col"
                                    className="px-3 py-2 font-semibold"
                                >
                                    Cân nặng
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
                            {searching &&
                                [1, 2, 3].map((row) => (
                                    <tr
                                        key={row}
                                        className="border-b border-slate-100"
                                        aria-hidden="true"
                                    >
                                        <td className="px-3 py-2">
                                            <Skeleton className="h-4 w-20" />
                                        </td>
                                        <td className="px-3 py-2">
                                            <Skeleton className="h-4 w-36" />
                                        </td>
                                        <td className="px-3 py-2">
                                            <Skeleton className="h-4 w-44" />
                                        </td>
                                        <td className="px-3 py-2">
                                            <Skeleton className="h-4 w-16" />
                                        </td>
                                        <td className="px-3 py-2">
                                            <Skeleton className="h-7 w-14" />
                                        </td>
                                    </tr>
                                ))}
                            {!searching &&
                                matches.map((patient) => (
                                    <tr
                                        key={patient.id}
                                        className="border-b border-slate-100 hover:bg-[#f5faff]"
                                    >
                                        <td className="px-3 py-2">
                                            {patient.code}
                                        </td>
                                        <td className="px-3 py-2 font-medium text-[#163344]">
                                            {patient.name}
                                        </td>
                                        <td className="px-3 py-2">
                                            {patient.address || '—'}
                                        </td>
                                        <td className="px-3 py-2">
                                            {patient.weight
                                                ? `${patient.weight} kg`
                                                : '—'}
                                        </td>
                                        <td className="px-3 py-2">
                                            <button
                                                type="button"
                                                className="his-btn his-btn--sm his-btn--dashed"
                                                aria-label={`Chọn ${patient.name}`}
                                                onClick={() => {
                                                    onSelect(patient);
                                                    changeOpen(false);
                                                }}
                                            >
                                                Chọn
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                    {message && (
                        <p
                            className="px-3 py-3 text-center text-sm text-[#456170]"
                            role="status"
                        >
                            {message}
                        </p>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
