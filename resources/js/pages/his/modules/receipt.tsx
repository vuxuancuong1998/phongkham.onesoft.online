import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import {
    Check,
    ChevronDown,
    FileSpreadsheet,
    Plus,
    RotateCcw,
    Trash2,
    X,
} from 'lucide-react';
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
import {
    formatPrice,
    parseStockQuantity,
    quantityFormat,
} from './drug-catalog/types';
import type { DrugCatalogItem } from './drug-catalog/types';
import '../../../../css/his-receipt.css';

type TempReceiptRow = {
    key: number;
    drug: DrugCatalogItem;
    soLuong: number;
    soLo: string;
    hanDung: string;
};

function formatDateVi(iso: string): string {
    const [year, month, day] = iso.split('-');
    if (!year || !month || !day) return iso;
    return `${day}/${month}/${year}`;
}

export function Receipt() {
    const [drugs, setDrugs] = useState<DrugCatalogItem[]>([]);
    const draftRequest = useRef<{ payload: string; key: string } | null>(null);
    const [query, setQuery] = useState('');
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [highlightIndex, setHighlightIndex] = useState(0);
    const [selectedDrug, setSelectedDrug] = useState<DrugCatalogItem | null>(
        null,
    );

    const [soLuong, setSoLuong] = useState('');
    const [soLo, setSoLo] = useState('');
    const [hanDung, setHanDung] = useState('');
    const [formError, setFormError] = useState('');

    const [tempRows, setTempRows] = useState<TempReceiptRow[]>([]);
    const nextKey = useRef(1);
    const [submitting, setSubmitting] = useState(false);
    const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

    const searchInputRef = useRef<HTMLInputElement>(null);
    const qtyInputRef = useRef<HTMLInputElement>(null);
    const searchBoxRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const listboxId = useId();

    useEffect(() => {
        const controller = new AbortController();
        hisRequest<DrugCatalogItem[]>('/his/duoc/thuoc-nhap-kho', {
            signal: controller.signal,
        })
            .then(setDrugs)
            .catch((error: Error) => {
                if (!controller.signal.aborted) toast.error(error.message);
            });
        return () => controller.abort();
    }, []);

    const filteredDrugs = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return drugs;
        return drugs.filter(
            (item) =>
                item.maTvt.toLowerCase().includes(q) ||
                item.tenTvt.toLowerCase().includes(q) ||
                item.hoatChat.toLowerCase().includes(q) ||
                item.sdk.toLowerCase().includes(q) ||
                item.barcode.toLowerCase().includes(q),
        );
    }, [query, drugs]);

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

    function selectDrug(drug: DrugCatalogItem) {
        setSelectedDrug(drug);
        setQuery(`${drug.maTvt} — ${drug.tenTvt}`);
        setDropdownOpen(false);
        setFormError('');
        qtyInputRef.current?.focus();
    }

    function resetForm() {
        setSelectedDrug(null);
        setQuery('');
        setSoLuong('');
        setSoLo('');
        setHanDung('');
        setFormError('');
        setHighlightIndex(0);
        searchInputRef.current?.focus();
    }

    function handleAddTemp() {
        if (!selectedDrug) {
            setFormError('Vui lòng chọn thuốc trong danh mục trước khi thêm.');
            setDropdownOpen(true);
            searchInputRef.current?.focus();
            return;
        }
        const qty = parseStockQuantity(soLuong);
        if (qty === null) {
            setFormError(
                'Nhập số lượng lớn hơn 0, tối đa 3 chữ số thập phân (ví dụ 2 hoặc 2,5).',
            );
            qtyInputRef.current?.focus();
            return;
        }
        if (!soLo.trim()) {
            setFormError('Vui lòng nhập số lô.');
            return;
        }
        if (!hanDung) {
            setFormError('Vui lòng chọn hạn dùng.');
            return;
        }

        setTempRows((current) => [
            ...current,
            {
                key: nextKey.current++,
                drug: selectedDrug,
                soLuong: qty,
                soLo: soLo.trim(),
                hanDung,
            },
        ]);
        toast.success(`Đã thêm ${selectedDrug.tenTvt} vào danh sách tạm.`);
        resetForm();
    }

    function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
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
        if (event.key === 'Enter') {
            event.preventDefault();
            if (dropdownOpen && filteredDrugs[highlightIndex]) {
                selectDrug(filteredDrugs[highlightIndex]);
            }
        }
    }

    function handleFieldKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (event.key === 'Enter') {
            event.preventDefault();
            handleAddTemp();
        }
    }

    async function handleImportFile(file: File | undefined) {
        if (!file || submitting) return;
        setSubmitting(true);
        try {
            const data = new FormData();
            data.append('tep', file);
            const rows = await hisRequest<Omit<TempReceiptRow, 'key'>[]>(
                '/his/duoc/doc-tep-nhap-kho',
                {
                    method: 'POST',
                    body: data,
                },
            );
            const imported = rows.map((row) => ({
                ...row,
                key: nextKey.current++,
            }));
            setTempRows((current) => [...current, ...imported]);
            toast.success(
                `Đã đưa ${rows.length} dòng thuốc vào danh sách tạm.`,
            );
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setSubmitting(false);
        }
    }

    async function handleCommitStock() {
        if (!tempRows.length || submitting) return;
        const rows = tempRows.map((row) => ({
            thuoc_id: row.drug.id,
            soluong: row.soLuong,
            solo: row.soLo,
            handung: row.hanDung,
        }));
        const payload = JSON.stringify(rows);
        if (draftRequest.current?.payload !== payload) {
            draftRequest.current = { payload, key: crypto.randomUUID() };
        }
        setSubmitting(true);
        try {
            const { id } = await hisRequest<{ id: number }>(
                '/his/duoc/phieu-nhap',
                {
                    method: 'POST',
                    body: JSON.stringify({
                        khoa_yeucau: draftRequest.current.key,
                        rows,
                    }),
                },
            );
            const savedKeys = new Set(tempRows.map((row) => row.key));
            setTempRows((current) =>
                current.filter((row) => !savedKeys.has(row.key)),
            );
            draftRequest.current = null;
            toast.success(
                `Đã ghi phiếu nhập kho #${id} (${rows.length} dòng thuốc).`,
            );
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setSubmitting(false);
        }
    }

    const totalQty = tempRows.reduce((sum, row) => sum + row.soLuong, 0);
    const totalValue = tempRows.some((row) => row.drug.giaBan === null)
        ? null
        : tempRows.reduce(
              (sum, row) => sum + row.soLuong * (row.drug.giaBan ?? 0),
              0,
          );

    return (
        <div className="rc-root">
            {/* Card 1: Thêm thuốc vào kho */}
            <section className="rc-card" aria-labelledby="rc-add-title">
                <header className="rc-card-header">
                    <h2 id="rc-add-title">Thêm thuốc vào kho</h2>
                </header>

                <div className="rc-card-body">
                    {/* Search Drug Combobox */}
                    <div className="rc-field rc-field--full">
                        <label htmlFor="rc-drug-search" className="rc-label">
                            Tìm thuốc trong danh mục{' '}
                            <span className="rc-req">*</span>
                        </label>
                        <div className="rc-combobox" ref={searchBoxRef}>
                            <input
                                id="rc-drug-search"
                                ref={searchInputRef}
                                type="text"
                                className="rc-input rc-combobox-input"
                                role="combobox"
                                aria-expanded={dropdownOpen}
                                aria-controls={listboxId}
                                aria-autocomplete="list"
                                placeholder="Tìm theo mã thuốc, tên thuốc hoặc mã vạch"
                                value={query}
                                onFocus={() => setDropdownOpen(true)}
                                onChange={(e) => {
                                    setQuery(e.target.value);
                                    setSelectedDrug(null);
                                    setDropdownOpen(true);
                                    setHighlightIndex(0);
                                    setFormError('');
                                }}
                                onKeyDown={handleSearchKeyDown}
                            />
                            <button
                                type="button"
                                className="rc-combobox-chevron"
                                aria-label="Mở danh sách thuốc"
                                tabIndex={-1}
                                onClick={() => {
                                    setDropdownOpen((prev) => !prev);
                                    searchInputRef.current?.focus();
                                }}
                            >
                                <ChevronDown size={16} aria-hidden="true" />
                            </button>

                            {dropdownOpen && (
                                <div
                                    id={listboxId}
                                    role="listbox"
                                    className="rc-dropdown"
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
                                                        ? 'rc-dropdown-item is-highlighted'
                                                        : 'rc-dropdown-item'
                                                }
                                                onMouseEnter={() =>
                                                    setHighlightIndex(idx)
                                                }
                                                onMouseDown={(event) => {
                                                    event.preventDefault();
                                                    selectDrug(drug);
                                                }}
                                            >
                                                <span className="rc-dropdown-item__name">
                                                    <strong>
                                                        {drug.maTvt}
                                                    </strong>{' '}
                                                    — {drug.tenTvt}
                                                </span>
                                                <span className="rc-dropdown-item__meta">
                                                    {drug.donVi} ·{' '}
                                                    {formatPrice(drug.giaBan)}
                                                </span>
                                            </button>
                                        ))
                                    ) : (
                                        <div className="rc-dropdown-empty">
                                            Không tìm thấy thuốc phù hợp trong
                                            danh mục.
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* 4-column Metadata & Entry Grid */}
                    <div className="rc-grid-4">
                        <label className="rc-field">
                            <span className="rc-label">Mã thuốc</span>
                            <input
                                className="rc-input rc-input--readonly"
                                value={selectedDrug?.maTvt ?? ''}
                                readOnly
                            />
                        </label>
                        <label className="rc-field">
                            <span className="rc-label">Tên thuốc</span>
                            <input
                                className="rc-input rc-input--readonly"
                                value={selectedDrug?.tenTvt ?? ''}
                                readOnly
                            />
                        </label>
                        <label className="rc-field">
                            <span className="rc-label">Đơn vị tính</span>
                            <input
                                className="rc-input rc-input--readonly"
                                value={selectedDrug?.donVi ?? ''}
                                readOnly
                            />
                        </label>
                        <label className="rc-field">
                            <span className="rc-label">Quy cách</span>
                            <input
                                className="rc-input rc-input--readonly"
                                value={
                                    selectedDrug?.hamLuong
                                        ? `${selectedDrug.donVi} (${selectedDrug.hamLuong})`
                                        : (selectedDrug?.donVi ?? '')
                                }
                                readOnly
                            />
                        </label>

                        <label className="rc-field">
                            <span className="rc-label">Hoạt chất</span>
                            <input
                                className="rc-input rc-input--readonly"
                                value={selectedDrug?.hoatChat ?? ''}
                                readOnly
                            />
                        </label>
                        <label className="rc-field">
                            <span className="rc-label">Hàm lượng</span>
                            <input
                                className="rc-input rc-input--readonly"
                                value={selectedDrug?.hamLuong ?? ''}
                                readOnly
                            />
                        </label>
                        <label className="rc-field">
                            <span className="rc-label">Số đăng ký</span>
                            <input
                                className="rc-input rc-input--readonly"
                                value={selectedDrug?.sdk ?? ''}
                                readOnly
                            />
                        </label>
                        <label className="rc-field">
                            <span className="rc-label">Nước sản xuất</span>
                            <input
                                className="rc-input rc-input--readonly"
                                value={selectedDrug ? 'Việt Nam' : ''}
                                readOnly
                            />
                        </label>

                        <label className="rc-field">
                            <span className="rc-label">Nhà sản xuất</span>
                            <input
                                className="rc-input rc-input--readonly"
                                value={selectedDrug?.hangSanXuat ?? ''}
                                readOnly
                            />
                        </label>
                        <label className="rc-field">
                            <span className="rc-label">Nhóm thuốc</span>
                            <input
                                className="rc-input rc-input--readonly"
                                value={selectedDrug?.nhom ?? ''}
                                readOnly
                            />
                        </label>
                        <label className="rc-field">
                            <span className="rc-label">Giá bán</span>
                            <input
                                className="rc-input rc-input--readonly is-num"
                                value={
                                    selectedDrug
                                        ? formatPrice(selectedDrug.giaBan)
                                        : ''
                                }
                                readOnly
                            />
                        </label>
                        <label className="rc-field">
                            <span className="rc-label">
                                Số lượng <span className="rc-req">*</span>
                            </span>
                            <input
                                ref={qtyInputRef}
                                className="rc-input"
                                type="text"
                                inputMode="decimal"
                                placeholder="Nhập số lượng"
                                value={soLuong}
                                onChange={(e) => {
                                    setSoLuong(e.target.value);
                                    setFormError('');
                                }}
                                onKeyDown={handleFieldKeyDown}
                            />
                        </label>

                        <label className="rc-field">
                            <span className="rc-label">
                                Số lô <span className="rc-req">*</span>
                            </span>
                            <input
                                className="rc-input"
                                type="text"
                                maxLength={60}
                                placeholder="Nhập số lô"
                                value={soLo}
                                onChange={(e) => {
                                    setSoLo(e.target.value);
                                    setFormError('');
                                }}
                                onKeyDown={handleFieldKeyDown}
                            />
                        </label>
                        <label className="rc-field">
                            <span className="rc-label">
                                Hạn dùng <span className="rc-req">*</span>
                            </span>
                            <input
                                className="rc-input"
                                type="date"
                                value={hanDung}
                                onChange={(e) => {
                                    setHanDung(e.target.value);
                                    setFormError('');
                                }}
                                onKeyDown={handleFieldKeyDown}
                            />
                        </label>
                    </div>

                    {formError && (
                        <p className="rc-error" role="alert">
                            {formError}
                        </p>
                    )}

                    {/* Action Bar */}
                    <div className="rc-actions">
                        <button
                            type="button"
                            className="rc-btn rc-btn--primary rc-btn--icon"
                            title="Thêm vào danh sách tạm (Enter)"
                            aria-label="Thêm vào danh sách tạm"
                            onClick={handleAddTemp}
                        >
                            <Plus size={18} aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            className="rc-btn"
                            onClick={resetForm}
                        >
                            <RotateCcw size={15} aria-hidden="true" />
                            <span>Hủy / Nhập mới</span>
                        </button>
                        <button
                            type="button"
                            className="rc-btn rc-btn--outline-primary"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <FileSpreadsheet size={15} aria-hidden="true" />
                            <span>Import Excel</span>
                        </button>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".xlsx,.csv"
                            hidden
                            onChange={(e) => {
                                void handleImportFile(e.target.files?.[0]);
                                e.target.value = '';
                            }}
                        />
                        <button
                            type="button"
                            className="rc-btn rc-btn--primary"
                            disabled={!tempRows.length || submitting}
                            aria-busy={submitting}
                            onClick={handleCommitStock}
                        >
                            {submitting ? (
                                <Spinner aria-hidden="true" />
                            ) : (
                                <Check size={15} aria-hidden="true" />
                            )}
                            <span>
                                {submitting ? 'Đang nhập kho…' : 'Nhập kho'}
                            </span>
                        </button>
                        <button
                            type="button"
                            className="rc-btn rc-btn--danger"
                            disabled={!tempRows.length || submitting}
                            onClick={() => setClearConfirmOpen(true)}
                        >
                            <X size={15} aria-hidden="true" />
                            <span>Hủy dữ liệu tạm</span>
                        </button>
                    </div>

                    <p className="rc-status-note" role="status">
                        {tempRows.length === 0
                            ? 'Chưa có thuốc trong dữ liệu tạm.'
                            : `Đang có ${tempRows.length} mặt hàng (tổng ${quantityFormat.format(totalQty)} đơn vị · ${formatPrice(totalValue)}) trong dữ liệu tạm.`}
                    </p>
                </div>
            </section>

            {/* Card 2: Danh sách thuốc đã thêm tạm */}
            <section className="rc-card" aria-labelledby="rc-temp-title">
                <header className="rc-card-header">
                    <h2 id="rc-temp-title">Danh sách thuốc đã thêm tạm</h2>
                </header>

                <div
                    className="rc-table-scroll"
                    role="region"
                    aria-label="Bảng danh sách thuốc đã thêm tạm"
                    tabIndex={0}
                >
                    <table className="rc-table">
                        <thead>
                            <tr>
                                <th scope="col" style={{ width: '64px' }}>
                                    STT
                                </th>
                                <th scope="col">Mã thuốc</th>
                                <th scope="col">Tên thuốc</th>
                                <th scope="col">Đơn vị tính</th>
                                <th scope="col" className="is-num">
                                    Số lượng
                                </th>
                                <th scope="col">Số lô</th>
                                <th scope="col">Hạn dùng</th>
                                <th scope="col" className="is-num">
                                    Giá bán
                                </th>
                                <th
                                    scope="col"
                                    style={{
                                        width: '72px',
                                        textAlign: 'center',
                                    }}
                                >
                                    Xóa
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {tempRows.map((row, index) => (
                                <tr key={row.key}>
                                    <td>{index + 1}</td>
                                    <td>{row.drug.maTvt}</td>
                                    <td>{row.drug.tenTvt}</td>
                                    <td>{row.drug.donVi}</td>
                                    <td className="is-num">
                                        {quantityFormat.format(row.soLuong)}
                                    </td>
                                    <td>{row.soLo}</td>
                                    <td>{formatDateVi(row.hanDung)}</td>
                                    <td className="is-num">
                                        {formatPrice(row.drug.giaBan)}
                                    </td>
                                    <td style={{ textAlign: 'center' }}>
                                        <button
                                            type="button"
                                            className="rc-row-delete"
                                            aria-label={`Xóa ${row.drug.tenTvt}`}
                                            title="Xóa khỏi danh sách tạm"
                                            onClick={() =>
                                                setTempRows((current) =>
                                                    current.filter(
                                                        (item) =>
                                                            item.key !==
                                                            row.key,
                                                    ),
                                                )
                                            }
                                        >
                                            <Trash2
                                                size={15}
                                                aria-hidden="true"
                                            />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {tempRows.length === 0 && (
                                <tr>
                                    <td colSpan={9} className="rc-empty">
                                        Chưa có thuốc trong dữ liệu tạm.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                        {tempRows.length > 0 && (
                            <tfoot>
                                <tr className="rc-summary-row">
                                    <td colSpan={4} className="is-num">
                                        Tổng cộng:
                                    </td>
                                    <td className="is-num">
                                        {quantityFormat.format(totalQty)}
                                    </td>
                                    <td colSpan={2} />
                                    <td className="is-num">
                                        {formatPrice(totalValue)}
                                    </td>
                                    <td />
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </section>

            {/* Confirm Clear Temp Dialog */}
            <Dialog open={clearConfirmOpen} onOpenChange={setClearConfirmOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Xác nhận hủy dữ liệu tạm</DialogTitle>
                        <DialogDescription>
                            Bạn có chắc muốn xóa toàn bộ {tempRows.length} thuốc
                            trong danh sách tạm không?
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <button
                            type="button"
                            className="rc-btn"
                            onClick={() => setClearConfirmOpen(false)}
                        >
                            Đóng
                        </button>
                        <button
                            type="button"
                            className="rc-btn rc-btn--danger-solid"
                            onClick={() => {
                                setTempRows([]);
                                setClearConfirmOpen(false);
                                toast.success('Đã xóa toàn bộ dữ liệu tạm.');
                            }}
                        >
                            Xác nhận hủy
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
