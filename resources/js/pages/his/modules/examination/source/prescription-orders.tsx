import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Plus } from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { DiagnosisChips } from '../diagnosis-chips';
import { diagnosisText, showAmount } from '../exam-orders';
import type {
    DrugCatalogRow,
    DrugDraft,
    DrugOrder,
    OrderUi,
} from '../exam-orders';
import {
    formatPrescriptionUsage,
    fromSaved,
    prescriptionLineAmount,
    PrescriptionRow,
    PrescriptionTableHeader,
    withPrescriptionUsage,
} from './prescription-row';

const emptyDrug: DrugDraft = {
    thuoc_id: 0,
    duongdung: '',
    songay: '',
    lieusang: '',
    lieutrua: '',
    lieuchieu: '',
    lieutoi: '',
    soluong: '',
    lieudung: '',
    cachdung: '',
    ghichu: '',
};

function calcAutoQuantity(entry: DrugDraft): string {
    const days = Number(entry.songay);
    if (!Number.isFinite(days) || days <= 0) return '';
    const perDay = [
        entry.lieusang,
        entry.lieutrua,
        entry.lieuchieu,
        entry.lieutoi,
    ].reduce((sum, val) => {
        const n = Number(val);
        return sum + (Number.isFinite(n) && n > 0 ? n : 0);
    }, 0);
    if (perDay <= 0) return '';
    const total = Math.round(days * perDay * 1000) / 1000;
    return String(total);
}

export function PrescriptionOrders({
    data,
    editable,
    save,
    notify,
    editing,
    onCancel,
    onUpdated,
}: OrderUi & {
    editing?: DrugOrder;
    onCancel: () => void;
    onUpdated: () => void;
}) {
    const [draft, setDraft] = useState<{ key: number; row: DrugDraft }[]>(
        () =>
            editing?.rows.map((row) => ({
                key: row.id,
                row: fromSaved(row),
            })) ?? [],
    );
    const nextRow = useRef(
        Math.max(0, ...(editing?.rows.map((row) => row.id) ?? [])) + 1,
    );
    const [entry, setEntry] = useState<DrugDraft>({ ...emptyDrug });
    const [qtyManual, setQtyManual] = useState(false);
    const [drugQuery, setDrugQuery] = useState('');
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [highlightIndex, setHighlightIndex] = useState(0);
    const [entryHint, setEntryHint] = useState('');
    const entryGridRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const searchBoxRef = useRef<HTMLDivElement>(null);
    const listboxId = useId();

    const [notes, setNotes] = useState(editing?.loidan ?? '');
    const [followUp, setFollowUp] = useState(editing?.thoigianhen ?? '');
    const [followUpDays, setFollowUpDays] = useState(
        String(editing?.songayhen ?? ''),
    );
    const [templateName] = useState('');
    const [oldOrder, setOldOrder] = useState('');
    const [showRemainingDrugs, setShowRemainingDrugs] = useState(false);
    const [pending, setPending] = useState(false);
    const catalog = data?.drugCatalog ?? [];
    const manualEntry = Boolean(
        data?.manualPrescription ||
        editing?.rows.some((row) => row.thuoc_id === null),
    );
    const orders =
        data?.orders.filter(
            (order): order is DrugOrder => order.type === 'thuoc',
        ) ?? [];
    const viewed = orders.find(({ id }) => String(id) === oldOrder);
    const remainingDrugs = data?.remainingDrugs ?? [];
    const disabled = !editable || !data || pending;
    const editDisabled = disabled || Boolean(viewed);

    const selectedDrug = catalog.find(({ id }) => id === entry.thuoc_id);
    const entryRoutes = Array.from(
        new Set(
            [
                selectedDrug?.duongdung,
                entry.duongdung,
                'Uống',
                'Tiêm',
                'Bôi ngoài',
            ].filter(Boolean) as string[],
        ),
    );

    const filteredDrugs = useMemo(() => {
        const q = drugQuery.trim().toLowerCase();
        if (!q) return catalog.slice(0, 30);
        return catalog
            .filter(
                (item) =>
                    item.mathuoc.toLowerCase().includes(q) ||
                    item.tenthuoc.toLowerCase().includes(q),
            )
            .slice(0, 30);
    }, [catalog, drugQuery]);

    useEffect(() => {
        const handlePointerDown = (event: MouseEvent) => {
            if (
                searchBoxRef.current &&
                !searchBoxRef.current.contains(event.target as Node)
            ) {
                setDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handlePointerDown);
        return () =>
            document.removeEventListener('mousedown', handlePointerDown);
    }, []);

    function selectDrug(drug: DrugCatalogRow) {
        setEntry((current) => ({
            ...current,
            thuoc_id: drug.id,
            duongdung: drug.duongdung ?? current.duongdung ?? '',
            cachdung:
                formatPrescriptionUsage(current, drug.donvi) ||
                drug.cachdung ||
                current.cachdung,
        }));
        setDrugQuery(`${drug.mathuoc} — ${drug.tenthuoc}`);
        setDropdownOpen(false);
        setEntryHint('');
    }

    function updateEntry(patch: Partial<DrugDraft>) {
        setEntry((current) => {
            const next = withPrescriptionUsage(
                current,
                patch,
                selectedDrug?.donvi,
            );
            if (
                !qtyManual &&
                ('songay' in patch ||
                    'lieusang' in patch ||
                    'lieutrua' in patch ||
                    'lieuchieu' in patch ||
                    'lieutoi' in patch)
            ) {
                const autoQty = calcAutoQuantity(next);
                if (autoQty) next.soluong = autoQty;
            }
            return next;
        });
        setEntryHint('');
    }

    function commitEntry() {
        if (editDisabled) return;

        let toAdd = entry;
        if (manualEntry) {
            toAdd = { ...toAdd, thuoc_id: null, tenthuoc: drugQuery.trim() };
        } else if (!toAdd.thuoc_id) {
            const q = drugQuery.trim().toLowerCase();
            const exact = q
                ? catalog.find(
                      (item) =>
                          item.mathuoc.toLowerCase() === q ||
                          item.tenthuoc.toLowerCase() === q,
                  )
                : undefined;
            const picked =
                exact ??
                (filteredDrugs.length === 1 && q
                    ? filteredDrugs[0]
                    : undefined);
            if (!picked) {
                setEntryHint(
                    'Vui lòng tìm và chọn thuốc từ danh mục trước khi thêm.',
                );
                setDropdownOpen(true);
                searchInputRef.current?.focus();
                return;
            }
            toAdd = {
                ...toAdd,
                thuoc_id: picked.id,
                duongdung: toAdd.duongdung || picked.duongdung || '',
                cachdung:
                    toAdd.cachdung === formatPrescriptionUsage(toAdd)
                        ? formatPrescriptionUsage(toAdd, picked.donvi) ||
                          picked.cachdung ||
                          ''
                        : toAdd.cachdung,
            };
        }

        const invalid = [
            {
                label: 'Tên thuốc',
                error: manualEntry && !toAdd.tenthuoc,
                message: 'Vui lòng nhập tên thuốc.',
            },
            {
                label: 'Đơn giá',
                error:
                    manualEntry &&
                    (!/^\d+(?:\.\d{1,2})?$/.test(toAdd.dongia ?? '') ||
                        Number(toAdd.dongia) > 9999999999999.99),
                message:
                    'Nhập đơn giá từ 0 trở lên, tối đa 2 chữ số thập phân.',
            },
            {
                label: 'Đường dùng',
                error: !toAdd.duongdung.trim(),
                message: 'Vui lòng chọn đường dùng.',
            },
            {
                label: 'Số ngày',
                error:
                    !/^\d+$/.test(toAdd.songay) ||
                    Number(toAdd.songay) < 1 ||
                    Number(toAdd.songay) > 65535,
                message: 'Số ngày phải là số nguyên từ 1 đến 65.535.',
            },
            {
                label: 'Số lượng',
                error:
                    !/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(toAdd.soluong) ||
                    Number(toAdd.soluong) <= 0 ||
                    Number(toAdd.soluong) > 999999999.999,
                message: 'Nhập số lượng lớn hơn 0, tối đa 3 chữ số thập phân.',
            },
            {
                label: 'Cách dùng',
                error:
                    !toAdd.cachdung.trim() ||
                    toAdd.cachdung.trim().length > 500,
                message: 'Nhập cách dùng, tối đa 500 ký tự.',
            },
        ].find((field) => field.error);
        if (invalid) {
            setEntryHint(invalid.message);
            entryGridRef.current
                ?.querySelector<HTMLElement>(`[aria-label="${invalid.label}"]`)
                ?.focus();
            return;
        }

        setOldOrder('');
        const key = nextRow.current++;
        setDraft((current) => [...current, { key, row: { ...toAdd } }]);
        setEntry({ ...emptyDrug });
        setQtyManual(false);
        setDrugQuery('');
        setDropdownOpen(false);
        setHighlightIndex(0);
        setEntryHint('');
        searchInputRef.current?.focus();
    }

    function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (manualEntry) {
            handleFieldKeyDown(event);
            return;
        }
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setDropdownOpen(true);
            setHighlightIndex((i) =>
                filteredDrugs.length ? (i + 1) % filteredDrugs.length : 0,
            );
            return;
        }
        if (event.key === 'ArrowUp') {
            event.preventDefault();
            setDropdownOpen(true);
            setHighlightIndex((i) =>
                filteredDrugs.length
                    ? (i - 1 + filteredDrugs.length) % filteredDrugs.length
                    : 0,
            );
            return;
        }
        if (event.key === 'Escape') {
            setDropdownOpen(false);
            return;
        }
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault();
            if (event.repeat || editDisabled) return;
            if (!entry.thuoc_id) {
                const picked =
                    dropdownOpen && drugQuery.trim()
                        ? filteredDrugs[highlightIndex]
                        : undefined;
                if (!picked) {
                    setEntryHint('Vui lòng tìm và chọn thuốc từ danh mục.');
                    setDropdownOpen(true);
                    return;
                }
                selectDrug(picked);
            }
            setDropdownOpen(false);
            focusNextEntryField(event.currentTarget);
        }
    }

    function focusNextEntryField(current: HTMLElement) {
        const fields = Array.from(
            entryGridRef.current?.querySelectorAll<HTMLElement>(
                'input:enabled, select:enabled',
            ) ?? [],
        );
        const position = fields.indexOf(current);
        const next = position >= 0 ? fields[position + 1] : undefined;
        if (next) next.focus();
        else if (position >= 0) commitEntry();
    }

    function handleFieldKeyDown(
        event: KeyboardEvent<HTMLInputElement | HTMLSelectElement>,
    ) {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
        event.preventDefault();
        if (!event.repeat && !editDisabled)
            focusNextEntryField(event.currentTarget);
    }

    const totalAmount = useMemo(() => {
        if (viewed) {
            return viewed.rows.reduce(
                (sum, row) =>
                    sum + (row.thanhtien != null ? Number(row.thanhtien) : 0),
                0,
            );
        }
        return draft.reduce((sum, { row }) => {
            const drug = catalog.find(({ id }) => id === row.thuoc_id);
            const previous = editing?.rows.find(
                (saved) => saved.thuoc_id === row.thuoc_id,
            );
            const price =
                row.thuoc_id === null
                    ? row.dongia
                    : previous
                      ? previous.dongia
                      : drug?.gia_ban;

            return sum + (prescriptionLineAmount(price, row.soluong) ?? 0);
        }, 0);
    }, [viewed, draft, catalog, editing]);

    async function submit(asTemplate = false, print = false) {
        if (editDisabled || !draft.length) return;
        setPending(true);
        try {
            await save(
                'thuoc',
                {
                    rows: draft.map(({ row }) => row),
                    loidan: notes,
                    thoigianhen: followUp,
                    songayhen: followUpDays,
                },
                asTemplate ? templateName.trim() : undefined,
                editing?.id,
                print,
            );
            if (!asTemplate) {
                setDraft([]);
                setEntry({ ...emptyDrug });
                setQtyManual(false);
                setDrugQuery('');
                setNotes('');
                setFollowUp('');
                setFollowUpDays('');
                if (editing) onUpdated();
            }
            notify(
                asTemplate
                    ? 'Đã lưu đơn mẫu.'
                    : editing
                      ? 'Đã cập nhật đơn thuốc.'
                      : 'Đã lưu chỉ định thuốc, vật tư.',
            );
        } catch (error) {
            notify((error as Error).message, true);
        } finally {
            setPending(false);
        }
    }

    return (
        <div className="kb-card kb-order-card">
            <div className="his-section-bar">
                <span className="his-section-bar__title">
                    CHỈ ĐỊNH THUỐC, VẬT TƯ
                    {editing ? ` · Sửa phiếu ${editing.code}` : ''}
                </span>
                <div className="his-section-bar__actions">
                    {editing && (
                        <button
                            type="button"
                            className="his-btn"
                            disabled={pending}
                            onClick={onCancel}
                        >
                            Hủy sửa
                        </button>
                    )}
                    <button
                        type="button"
                        className="his-btn his-btn--primary"
                        disabled={editDisabled || !draft.length}
                        aria-busy={pending}
                        onClick={() => void submit()}
                    >
                        {pending && <Spinner aria-hidden="true" />}
                        {pending ? 'Đang lưu…' : 'Lưu (F4)'}
                    </button>
                    <button
                        type="button"
                        className="his-btn his-btn--primary"
                        disabled={editDisabled || !draft.length}
                        onClick={() => void submit(false, true)}
                    >
                        Lưu và in
                    </button>
                    <button type="button" className="his-btn" disabled>
                        In đơn (F10)
                    </button>
                    {/* <button type="button" className="his-btn his-btn--primary" onClick={reload} disabled={!data && !editable}>Làm mới (F5)</button> */}
                    {/* <button type="button" className="his-btn his-btn--navy" disabled={editDisabled}
                        onClick={() => { searchInputRef.current?.focus(); setDropdownOpen(true); }}>Tra cứu thuốc</button>
                    <button type="button" className="his-btn his-btn--navy" disabled>Thuốc còn SD</button> */}
                </div>
            </div>
            <div className="kb-panel-body">
                <div className="kb-grid-3">
                    {/* <div className="kb-field">
                        <label className="kb-field__label kb-field__label--sm">
                            Kho thuốc
                            <span className="req-star">*</span>
                        </label>
                        <select className="his-select" disabled>
                            <option>{data ? 'Kho thuốc' : '—'}</option>
                        </select>
                    </div> */}

                    <div className="kb-field">
                        <label className="kb-field__label kb-field__label--sm">
                            Bác sĩ kê đơn
                        </label>
                        <input
                            className="his-input"
                            type="text"
                            value={data?.doctor ?? ''}
                            disabled
                        />
                    </div>
                </div>
                <div className="kb-field">
                    <label className="kb-field__label">Chẩn đoán</label>
                    <div className="kb-field__control">
                        <DiagnosisChips
                            items={
                                data?.primary
                                    ? [diagnosisText(data.primary)]
                                    : []
                            }
                        />
                    </div>
                </div>
                <div className="kb-field">
                    <label className="kb-field__label">
                        Chẩn đoán kèm theo
                    </label>
                    <div className="kb-field__control">
                        <DiagnosisChips
                            items={(data?.secondary ?? []).map(diagnosisText)}
                        />
                    </div>
                </div>

                {/* <PrescriptionFollowUp date={viewed ? viewed.thoigianhen ?? '' : followUp}
                    days={viewed ? String(viewed.songayhen ?? '') : followUpDays}
                    disabled={editDisabled} onDate={setFollowUp} onDays={setFollowUpDays} /> */}
                {/* <div className="kb-grid-3">
                    <div className="kb-field">
                        <label className="kb-field__label kb-field__label--sm">Đơn mẫu</label>
                        <div className="kb-field__control">
                            <select className="his-select" value={selectedTemplate} disabled={editDisabled} onChange={(event) => {
                                const value = event.target.value;
                                setSelectedTemplate(value);
                                const template = templates.find(({ id }) => String(id) === value);
                                if (template) setDraft(template.rows.map((row) => ({ key: nextRow.current++, row: fromSaved(row) })));
                            }}>
                                <option value="">Chọn đơn mẫu</option>
                                {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                            </select>
                            <button type="button" className="his-btn his-btn--icon-blue" disabled>⋮</button>
                        </div>
                    </div>
                    <div className="kb-field">
                        <label className="kb-field__label kb-field__label--sm">Phác đồ mẫu</label>
                        <div className="kb-field__control">
                            <select className="his-select" disabled>
                                <option>Chọn phác đồ</option>
                            </select>
                            <button type="button" className="his-btn his-btn--icon-blue" disabled>⋮</button>
                        </div>
                    </div>
                    <div className="kb-field">
                        <label className="kb-field__label kb-field__label--sm">Đơn cũ</label>
                        <div className="kb-field__control">
                            <select className="his-select" value={oldOrder} onChange={(event) => setOldOrder(event.target.value)} disabled={pending || Boolean(editing)}>
                                <option value="">Chọn đơn cũ</option>
                                {orders.map((order) => <option value={order.id} key={order.id}>{order.code}</option>)}
                            </select>
                            <button type="button" className="his-btn his-btn--icon-blue" disabled>⋮</button>
                        </div>
                    </div>
                </div> */}

                {/* Direct quick-entry prescription bar */}
                <div
                    className={
                        manualEntry
                            ? 'rx-entry-box rx-entry--manual'
                            : 'rx-entry-box'
                    }
                >
                    <div
                        className="rx-entry-grid rx-entry-head"
                        aria-hidden="true"
                    >
                        <span>
                            {manualEntry
                                ? 'Tên thuốc / ĐVT'
                                : 'Tên thuốc/ mã thuốc'}{' '}
                            <em className="rx-req">(*)</em>
                        </span>
                        <span>
                            Đường dùng <em className="rx-req">(*)</em>
                        </span>
                        <span>
                            S.ngày <em className="rx-req">(*)</em>
                        </span>
                        <span>Sáng</span>
                        <span>Trưa</span>
                        <span>Chiều</span>
                        <span>Tối</span>
                        <span>
                            SL <em className="rx-req">(*)</em>
                        </span>
                        {manualEntry && (
                            <span>
                                Đơn giá <em className="rx-req">(*)</em>
                            </span>
                        )}
                        <span>
                            Cách dùng <em className="rx-req">(*)</em>
                        </span>
                        <span />
                    </div>
                    <div
                        className="rx-entry-grid rx-entry-inputs"
                        ref={entryGridRef}
                    >
                        <div
                            className={
                                manualEntry
                                    ? 'rx-drug-search rx-manual-drug'
                                    : 'rx-drug-search'
                            }
                            ref={searchBoxRef}
                        >
                            <div>
                                <label
                                    className="rx-compact-label"
                                    htmlFor={listboxId + '-search'}
                                >
                                    {manualEntry
                                        ? 'Tên thuốc'
                                        : 'Tên hoặc mã thuốc'}
                                </label>
                                <input
                                    id={listboxId + '-search'}
                                    ref={searchInputRef}
                                    type="text"
                                    className="his-input rx-drug-input"
                                    role={manualEntry ? undefined : 'combobox'}
                                    aria-label={
                                        manualEntry
                                            ? 'Tên thuốc'
                                            : 'Tìm kiếm mã thuốc hoặc tên thuốc'
                                    }
                                    aria-expanded={
                                        manualEntry ? undefined : dropdownOpen
                                    }
                                    aria-controls={
                                        manualEntry ? undefined : listboxId
                                    }
                                    aria-autocomplete={
                                        manualEntry ? undefined : 'list'
                                    }
                                    placeholder={
                                        manualEntry
                                            ? 'Nhập tên thuốc'
                                            : 'Nhập mã thuốc hoặc tên thuốc…'
                                    }
                                    maxLength={255}
                                    value={drugQuery}
                                    disabled={editDisabled}
                                    onFocus={() => {
                                        if (!manualEntry) setDropdownOpen(true);
                                    }}
                                    onChange={(event) => {
                                        setDrugQuery(event.target.value);
                                        setEntry((current) => ({
                                            ...current,
                                            thuoc_id: 0,
                                        }));
                                        setDropdownOpen(!manualEntry);
                                        setHighlightIndex(0);
                                        setEntryHint('');
                                    }}
                                    onKeyDown={handleSearchKeyDown}
                                />
                            </div>
                            {manualEntry && (
                                <label className="rx-entry-field">
                                    <span className="rx-compact-label">
                                        Đơn vị tính
                                    </span>
                                    <input
                                        className="his-input"
                                        aria-label="Đơn vị tính"
                                        placeholder="ĐVT"
                                        maxLength={50}
                                        value={entry.donvi ?? ''}
                                        disabled={editDisabled}
                                        onChange={(event) =>
                                            updateEntry({
                                                donvi: event.target.value,
                                            })
                                        }
                                        onKeyDown={handleFieldKeyDown}
                                    />
                                </label>
                            )}
                            {!manualEntry && dropdownOpen && !editDisabled && (
                                <div
                                    id={listboxId}
                                    role="listbox"
                                    className="rx-drug-dropdown"
                                >
                                    {filteredDrugs.length > 0 ? (
                                        filteredDrugs.map((drug, idx) => (
                                            <button
                                                key={drug.id}
                                                type="button"
                                                role="option"
                                                aria-selected={
                                                    idx === highlightIndex
                                                }
                                                className={
                                                    idx === highlightIndex
                                                        ? 'rx-drug-option is-highlighted'
                                                        : 'rx-drug-option'
                                                }
                                                onMouseEnter={() =>
                                                    setHighlightIndex(idx)
                                                }
                                                tabIndex={-1}
                                                onMouseDown={(event) =>
                                                    event.preventDefault()
                                                }
                                                onClick={() => selectDrug(drug)}
                                            >
                                                <span className="rx-drug-option__main">
                                                    <strong>
                                                        {drug.mathuoc}
                                                    </strong>{' '}
                                                    — {drug.tenthuoc}
                                                </span>
                                                <span className="rx-drug-option__meta">
                                                    {drug.donvi}
                                                    {drug.gia_ban != null
                                                        ? ` · ${showAmount(drug.gia_ban)}`
                                                        : ''}
                                                </span>
                                            </button>
                                        ))
                                    ) : (
                                        <div className="rx-drug-empty">
                                            Không tìm thấy thuốc phù hợp.
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <label className="rx-entry-field">
                            <span className="rx-compact-label">Đường dùng</span>
                            <select
                                className="his-select"
                                aria-label="Đường dùng"
                                value={entry.duongdung}
                                disabled={editDisabled}
                                onChange={(event) =>
                                    updateEntry({
                                        duongdung: event.target.value,
                                    })
                                }
                                onKeyDown={handleFieldKeyDown}
                            >
                                <option value="">Chọn</option>
                                {entryRoutes.map((route) => (
                                    <option key={route} value={route}>
                                        {route}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="rx-entry-field">
                            <span className="rx-compact-label">Số ngày</span>
                            <input
                                className="his-input"
                                type="number"
                                min="1"
                                aria-label="Số ngày"
                                placeholder="Ngày"
                                value={entry.songay}
                                disabled={editDisabled}
                                onChange={(event) =>
                                    updateEntry({ songay: event.target.value })
                                }
                                onKeyDown={handleFieldKeyDown}
                            />
                        </label>
                        <label className="rx-entry-field">
                            <span className="rx-compact-label">Liều sáng</span>
                            <input
                                className="his-input"
                                type="number"
                                min="0"
                                step="0.001"
                                aria-label="Liều sáng"
                                placeholder="Sáng"
                                value={entry.lieusang}
                                disabled={editDisabled}
                                onChange={(event) =>
                                    updateEntry({
                                        lieusang: event.target.value,
                                    })
                                }
                                onKeyDown={handleFieldKeyDown}
                            />
                        </label>
                        <label className="rx-entry-field">
                            <span className="rx-compact-label">Liều trưa</span>
                            <input
                                className="his-input"
                                type="number"
                                min="0"
                                step="0.001"
                                aria-label="Liều trưa"
                                placeholder="Trưa"
                                value={entry.lieutrua}
                                disabled={editDisabled}
                                onChange={(event) =>
                                    updateEntry({
                                        lieutrua: event.target.value,
                                    })
                                }
                                onKeyDown={handleFieldKeyDown}
                            />
                        </label>
                        <label className="rx-entry-field">
                            <span className="rx-compact-label">Liều chiều</span>
                            <input
                                className="his-input"
                                type="number"
                                min="0"
                                step="0.001"
                                aria-label="Liều chiều"
                                placeholder="Chiều"
                                value={entry.lieuchieu}
                                disabled={editDisabled}
                                onChange={(event) =>
                                    updateEntry({
                                        lieuchieu: event.target.value,
                                    })
                                }
                                onKeyDown={handleFieldKeyDown}
                            />
                        </label>
                        <label className="rx-entry-field">
                            <span className="rx-compact-label">Liều tối</span>
                            <input
                                className="his-input"
                                type="number"
                                min="0"
                                step="0.001"
                                aria-label="Liều tối"
                                placeholder="Tối"
                                value={entry.lieutoi}
                                disabled={editDisabled}
                                onChange={(event) =>
                                    updateEntry({ lieutoi: event.target.value })
                                }
                                onKeyDown={handleFieldKeyDown}
                            />
                        </label>
                        <label className="rx-entry-field">
                            <span className="rx-compact-label">Số lượng</span>
                            <input
                                className="his-input"
                                type="number"
                                min="0.001"
                                step="0.001"
                                aria-label="Số lượng"
                                placeholder="SL"
                                value={entry.soluong}
                                disabled={editDisabled}
                                onChange={(event) => {
                                    setQtyManual(true);
                                    updateEntry({
                                        soluong: event.target.value,
                                    });
                                }}
                                onKeyDown={handleFieldKeyDown}
                            />
                        </label>

                        {manualEntry && (
                            <label className="rx-entry-field">
                                <span className="rx-compact-label">
                                    Đơn giá
                                </span>
                                <input
                                    className="his-input"
                                    type="number"
                                    min="0"
                                    max="9999999999999.99"
                                    step="0.01"
                                    aria-label="Đơn giá"
                                    placeholder="Đơn giá"
                                    value={entry.dongia ?? ''}
                                    disabled={editDisabled}
                                    onChange={(event) =>
                                        updateEntry({
                                            dongia: event.target.value,
                                        })
                                    }
                                    onKeyDown={handleFieldKeyDown}
                                />
                            </label>
                        )}
                        <div className="rx-usage-group">
                            <label className="rx-entry-field">
                                <span className="rx-compact-label">
                                    Liều dùng
                                </span>
                                <input
                                    className="his-input"
                                    type="text"
                                    aria-label="Liều dùng"
                                    placeholder="Liều dùng"
                                    value={entry.lieudung}
                                    disabled={editDisabled}
                                    onChange={(event) =>
                                        updateEntry({
                                            lieudung: event.target.value,
                                        })
                                    }
                                    onKeyDown={handleFieldKeyDown}
                                />
                            </label>
                            <label className="rx-entry-field">
                                <span className="rx-compact-label">
                                    Cách dùng
                                </span>
                                <input
                                    className="his-input"
                                    type="text"
                                    aria-label="Cách dùng"
                                    placeholder="Cách dùng"
                                    value={entry.cachdung}
                                    disabled={editDisabled}
                                    onChange={(event) =>
                                        updateEntry({
                                            cachdung: event.target.value,
                                        })
                                    }
                                    onKeyDown={handleFieldKeyDown}
                                />
                            </label>
                            <label className="rx-entry-field">
                                <span className="rx-compact-label">
                                    Ghi chú
                                </span>
                                <input
                                    className="his-input"
                                    type="text"
                                    aria-label="Ghi chú"
                                    placeholder="Ghi chú"
                                    value={entry.ghichu}
                                    disabled={editDisabled}
                                    onChange={(event) =>
                                        updateEntry({
                                            ghichu: event.target.value,
                                        })
                                    }
                                    onKeyDown={handleFieldKeyDown}
                                />
                            </label>
                        </div>

                        <button
                            type="button"
                            className="his-btn his-btn--primary rx-add-btn"
                            title="Thêm thuốc vào đơn (Enter ở ô cuối)"
                            aria-label="Thêm thuốc vào đơn"
                            disabled={editDisabled}
                            onClick={commitEntry}
                        >
                            <Plus size={16} aria-hidden="true" />
                        </button>
                    </div>
                    {entryHint && (
                        <p className="rx-entry-hint" role="alert">
                            {entryHint}
                        </p>
                    )}
                </div>

                <div
                    className="his-table-scroll"
                    role="region"
                    aria-label="Bảng thuốc đã kê"
                    tabIndex={0}
                >
                    <table className="his-table" style={{ minWidth: '1680px' }}>
                        <PrescriptionTableHeader />
                        <tbody>
                            {viewed
                                ? viewed.rows.map((row, index) => (
                                      <PrescriptionRow
                                          key={row.id}
                                          row={fromSaved(row)}
                                          position={index}
                                          catalog={catalog}
                                          saved={row}
                                          disabled
                                          onRemove={() => {}}
                                          onChange={() => {}}
                                      />
                                  ))
                                : draft.map(({ key, row }, index) => (
                                      <PrescriptionRow
                                          key={key}
                                          row={row}
                                          position={index}
                                          catalog={catalog}
                                          disabled={disabled}
                                          saved={
                                              row.thuoc_id === null
                                                  ? undefined
                                                  : editing?.rows.find(
                                                        (saved) =>
                                                            saved.thuoc_id ===
                                                            row.thuoc_id,
                                                    )
                                          }
                                          onChange={(change) =>
                                              setDraft((current) =>
                                                  current.map((item) =>
                                                      item.key === key
                                                          ? {
                                                                key,
                                                                row: {
                                                                    ...item.row,
                                                                    ...change,
                                                                },
                                                            }
                                                          : item,
                                                  ),
                                              )
                                          }
                                          onRemove={() =>
                                              setDraft((current) =>
                                                  current.filter(
                                                      (item) =>
                                                          item.key !== key,
                                                  ),
                                              )
                                          }
                                      />
                                  ))}
                            {!viewed && !draft.length && (
                                <tr>
                                    <td
                                        colSpan={16}
                                        className="his-table-empty"
                                    >
                                        Không có dữ liệu
                                    </td>
                                </tr>
                            )}
                        </tbody>
                        {(viewed
                            ? viewed.rows.length > 0
                            : draft.length > 0) && (
                            <tfoot>
                                <tr className="rx-table-summary">
                                    <td
                                        colSpan={12}
                                        style={{
                                            textAlign: 'right',
                                            fontWeight: 700,
                                        }}
                                    >
                                        Tổng cộng:
                                    </td>
                                    <td
                                        style={{
                                            fontWeight: 700,
                                            color: '#d92626',
                                        }}
                                    >
                                        {showAmount(totalAmount)}
                                    </td>
                                    <td colSpan={3} />
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>

                <div className="kb-field">
                    <label className="kb-field__label">Lời dặn bác sỹ</label>
                    <div className="kb-field__control rx-notes-control">
                        <select
                            className="his-select"
                            style={{ maxWidth: '220px' }}
                            value=""
                            disabled={editDisabled}
                            onChange={(event) => setNotes(event.target.value)}
                        >
                            <option value="">Chọn lời dặn</option>
                            <option>
                                Uống thuốc đúng giờ, tái khám khi hết thuốc
                            </option>
                        </select>
                        <input
                            className="his-input"
                            type="text"
                            placeholder="Nhập lời dặn bác sỹ..."
                            disabled={editDisabled}
                            value={viewed ? (viewed.loidan ?? '') : notes}
                            onChange={(event) => setNotes(event.target.value)}
                        />
                    </div>
                </div>
            </div>
            <div className="template-save-bar template-save-bar--split">
                <label className="his-check">
                    <input
                        type="checkbox"
                        checked={showRemainingDrugs}
                        disabled={!data}
                        onChange={(event) =>
                            setShowRemainingDrugs(event.target.checked)
                        }
                    />
                    Hiển thị thuốc BN chưa SD hết
                </label>
                {/* <div style={{"display": "flex", "alignItems": "center", "gap": "8px"}}>
                    <label style={{"fontSize": "12.5px"}}>Tên mẫu chỉ định</label>
                    <input className="his-input" type="text" placeholder="Nhập tên mẫu" style={{"width": "220px"}} disabled={editDisabled}
                        value={templateName} maxLength={100} onChange={(event) => setTemplateName(event.target.value)} />
                    <button type="button" className="his-btn his-btn--primary his-btn--sm" disabled={editDisabled || !draft.length || !templateName.trim()}
                        onClick={() => void submit(true)}>Lưu mẫu</button>
                </div> */}
            </div>
            {showRemainingDrugs && data && (
                <div className="bhyt-med-summary">
                    <div className="bhyt-med-summary__title">
                        {remainingDrugs.length
                            ? 'Thuốc còn ngày sử dụng theo đơn trước'
                            : 'Không có thuốc còn ngày sử dụng theo đơn trước.'}
                    </div>
                    {remainingDrugs.map((drug) => (
                        <div className="bhyt-med-summary__item" key={drug.id}>
                            {drug.code ? `${drug.code} — ` : ''}
                            {drug.name} · {drug.orderCode} ({drug.issuedDate}) ·{' '}
                            <span className="bhyt-med-summary__days">
                                Còn {drug.daysLeft} ngày
                            </span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
