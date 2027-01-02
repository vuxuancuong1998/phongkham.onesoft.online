import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import {
    Barcode,
    Calendar,
    Plus,
    Printer,
    ReceiptText,
    Search,
    User,
    UserPlus,
    X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { hisRequest } from '@/lib/his-request';
import { Spinner } from '@/components/ui/spinner';
import {
    moneyFormat,
    parseStockQuantity,
    quantityFormat,
} from './drug-catalog/types';
import '../../../../css/his-sales.css';

type SaleProduct = {
    id: number;
    maHang: string;
    barcode: string;
    tenHang: string;
    donVi: string;
    tonKho: number;
    giaBan: number;
    batches: { id: number; soLo: string; hanDung: string; ton: number }[];
    huongDanMacDinh: string;
};

type CartItem = {
    lineKey: number;
    product: SaleProduct;
    soLo: string;
    hanDung: string;
    soLuong: string;
    donGia: number;
    huongDan: string;
};

type InvoiceTab = {
    id: number;
    label: string;
    customer: string;
    items: CartItem[];
    discount: string;
    paidManual: string | null;
    paymentMethod: 'Tiền mặt' | 'Chuyển khoản (QR)' | 'Thẻ ngân hàng';
    printMode: 'In trên giấy in nhiệt' | 'In khổ A5' | 'Không in';
    note: string;
};

type CompletedSale = {
    id: number;
    cancelled: boolean;
    code: string;
    time: string;
    customer: string;
    itemCount: number;
    total: number;
    paymentMethod: string;
};

const saleUrl = '/his/don-ban-hang';
const lineTotal = (qty: number, price: number) =>
    Math.round((Math.round(qty * 1000) * Math.round(price * 100)) / 1000) / 100;
const roundMoney = (value: number) => Math.round(value * 100) / 100;

function createEmptyInvoice(id: number): InvoiceTab {
    return {
        id,
        label: `Hóa đơn ${id}`,
        customer: '',
        items: [],
        discount: '0',
        paidManual: null,
        paymentMethod: 'Tiền mặt',
        printMode: 'In trên giấy in nhiệt',
        note: '',
    };
}

export function Sales() {
    const nextInvoiceId = useRef(2);
    const nextLineKey = useRef(1);
    const pending = useRef(new Map<number, string>());
    const operation = useRef(false);

    const [products, setProducts] = useState<SaleProduct[]>([]);
    const [invoices, setInvoices] = useState<InvoiceTab[]>(() => [
        createEmptyInvoice(1),
    ]);
    const [activeId, setActiveId] = useState<number>(1);
    const [storeName, setStoreName] = useState('Nhà thuốc Phòng khám');
    const [counterName, setCounterName] = useState('Quầy thu 01');

    // Drug search combobox
    const [searchQuery, setSearchQuery] = useState('');
    const [searchOpen, setSearchOpen] = useState(false);
    const [highlightIndex, setHighlightIndex] = useState(0);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const customerInputRef = useRef<HTMLInputElement>(null);
    const searchBoxRef = useRef<HTMLDivElement>(null);
    const listboxId = useId();

    // Checkout & history state
    const [paying, setPaying] = useState(false);
    const [cancelling, setCancelling] = useState(false);
    const [historyOpen, setHistoryOpen] = useState(false);
    const [completedSales, setCompletedSales] = useState<CompletedSale[]>([]);

    const activeInvoice =
        invoices.find((inv) => inv.id === activeId) ?? invoices[0];

    const historyQuery = new URLSearchParams({
        cuahang: storeName,
        quay: counterName,
    }).toString();
    const filteredProducts = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const rank = (product: SaleProduct) =>
            product.barcode.toLowerCase() === q
                ? 0
                : product.maHang.toLowerCase() === q
                  ? 1
                  : 2;
        if (!q) return products.slice(0, 50);

        return products
            .filter((product) =>
                [product.barcode, product.maHang, product.tenHang].some(
                    (text) => text.toLowerCase().includes(q),
                ),
            )
            .sort((a, b) => rank(a) - rank(b))
            .slice(0, 50);
    }, [products, searchQuery]);

    useEffect(() => {
        const controller = new AbortController();
        hisRequest<SaleProduct[]>(`${saleUrl}/thuoc`, {
            signal: controller.signal,
        })
            .then(setProducts)
            .catch((error: Error) => {
                if (!controller.signal.aborted) toast.error(error.message);
            });
        return () => controller.abort();
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        setCompletedSales([]);
        hisRequest<CompletedSale[]>(`${saleUrl}/hoa-don?${historyQuery}`, {
            signal: controller.signal,
        })
            .then(setCompletedSales)
            .catch((error: Error) => {
                if (!controller.signal.aborted) toast.error(error.message);
            });
        return () => controller.abort();
    }, [historyQuery, historyOpen]);

    async function refreshStock() {
        const current = await hisRequest<SaleProduct[]>(`${saleUrl}/thuoc`);
        setProducts(current);
        setInvoices((drafts) =>
            drafts.map((draft) => ({
                ...draft,
                items: draft.items.map((line) => {
                    const product = current.find(
                        (item) => item.id === line.product.id,
                    );
                    const batches = product?.batches ?? [];
                    const missing = line.product.batches.find(
                        (batch) => batch.soLo === line.soLo,
                    );
                    const visible =
                        missing &&
                        !batches.some((batch) => batch.id === missing.id)
                            ? [...batches, { ...missing, ton: 0 }]
                            : batches;
                    return {
                        ...line,
                        donGia: product?.giaBan ?? line.donGia,
                        product: {
                            ...(product ?? line.product),
                            batches: visible,
                            tonKho: product?.tonKho ?? 0,
                        },
                    };
                }),
            })),
        );
    }

    // Close dropdown on outside click
    useEffect(() => {
        const handlePointerDown = (event: MouseEvent) => {
            if (
                searchBoxRef.current &&
                !searchBoxRef.current.contains(event.target as Node)
            ) {
                setSearchOpen(false);
            }
        };
        document.addEventListener('mousedown', handlePointerDown);
        return () =>
            document.removeEventListener('mousedown', handlePointerDown);
    }, []);

    // Global POS shortcuts: F3 (search drug), F4 (customer), F9 (checkout)
    useEffect(() => {
        const handleKey = (event: globalThis.KeyboardEvent) => {
            if (event.key === 'F3') {
                event.preventDefault();
                searchInputRef.current?.focus();
                setSearchOpen(true);
            } else if (event.key === 'F4') {
                event.preventDefault();
                customerInputRef.current?.focus();
            } else if (event.key === 'F9') {
                event.preventDefault();
                void handleCheckout();
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    });

    function updateInvoice(updater: (inv: InvoiceTab) => InvoiceTab) {
        if (operation.current) return;
        setInvoices((current) =>
            current.map((inv) =>
                inv.id === activeInvoice.id ? updater(inv) : inv,
            ),
        );
    }

    function addProductToInvoice(product: SaleProduct, forceNewLine = false) {
        updateInvoice((inv) => {
            const availableBatches = product.batches
                .map((batch) => ({
                    ...batch,
                    available:
                        Math.round(
                            (batch.ton -
                                inv.items
                                    .filter(
                                        (line) =>
                                            line.product.id === product.id &&
                                            line.soLo === batch.soLo,
                                    )
                                    .reduce(
                                        (sum, line) =>
                                            sum +
                                            (parseStockQuantity(line.soLuong) ??
                                                0),
                                        0,
                                    )) *
                                1000,
                        ) / 1000,
                }))
                .filter((batch) => batch.available > 0);
            const firstBatch = availableBatches[0];
            if (!firstBatch) return inv;
            const amount = Math.min(1, firstBatch.available);
            if (!forceNewLine) {
                const existing = inv.items.find(
                    (line) =>
                        line.product.id === product.id &&
                        line.soLo === firstBatch.soLo,
                );
                if (existing) {
                    return {
                        ...inv,
                        items: inv.items.map((line) =>
                            line.lineKey === existing.lineKey
                                ? {
                                      ...line,
                                      soLuong: String(
                                          Math.round(
                                              ((parseStockQuantity(
                                                  line.soLuong,
                                              ) ?? 0) +
                                                  amount) *
                                                  1000,
                                          ) / 1000,
                                      ),
                                  }
                                : line,
                        ),
                    };
                }
            }
            return {
                ...inv,
                items: [
                    ...inv.items,
                    {
                        lineKey: nextLineKey.current++,
                        product,
                        soLo: firstBatch.soLo,
                        hanDung: firstBatch.hanDung,
                        soLuong: String(amount),
                        donGia: product.giaBan,
                        huongDan: product.huongDanMacDinh,
                    },
                ],
            };
        });
        setSearchQuery('');
        setSearchOpen(false);
        setHighlightIndex(0);
    }

    function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setSearchOpen(true);
            setHighlightIndex((i) =>
                filteredProducts.length ? (i + 1) % filteredProducts.length : 0,
            );
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setSearchOpen(true);
            setHighlightIndex((i) =>
                filteredProducts.length
                    ? (i - 1 + filteredProducts.length) %
                      filteredProducts.length
                    : 0,
            );
        } else if (event.key === 'Escape') {
            setSearchOpen(false);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            const query = searchQuery.trim().toLowerCase();
            if (!query) return;
            const barcodeMatches = filteredProducts.filter(
                (product) => product.barcode.toLowerCase() === query,
            );
            if (barcodeMatches.length > 1) {
                toast.info(
                    'Mã vạch trùng. Hãy chọn đúng thuốc trong danh sách.',
                );
                return;
            }
            const selected =
                barcodeMatches[0] ?? filteredProducts[highlightIndex];
            if (selected) {
                addProductToInvoice(selected);
            }
        }
    }

    function addInvoiceTab() {
        const id = nextInvoiceId.current++;
        setInvoices((current) => [...current, createEmptyInvoice(id)]);
        setActiveId(id);
    }

    function closeInvoiceTab(id: number) {
        pending.current.delete(id);
        if (invoices.length === 1) {
            setInvoices([createEmptyInvoice(1)]);
            setActiveId(1);
            return;
        }
        const remaining = invoices.filter((inv) => inv.id !== id);
        setInvoices(remaining);
        if (activeId === id) {
            setActiveId(remaining[remaining.length - 1].id);
        }
    }

    const totalQty = activeInvoice.items.reduce(
        (sum, item) => sum + (parseStockQuantity(item.soLuong) ?? 0),
        0,
    );
    const subTotal = activeInvoice.items.reduce(
        (sum, item) =>
            sum + lineTotal(parseStockQuantity(item.soLuong) ?? 0, item.donGia),
        0,
    );
    const discountNum = roundMoney(
        Math.max(0, Math.min(subTotal, Number(activeInvoice.discount) || 0)),
    );
    const payable = roundMoney(Math.max(0, subTotal - discountNum));
    const paidValue =
        activeInvoice.paidManual !== null
            ? Number(activeInvoice.paidManual) || 0
            : payable;
    const changeAmount = roundMoney(paidValue - payable);

    async function handleCheckout() {
        if (operation.current) return;
        if (!activeInvoice.items.length) {
            toast.error('Hóa đơn chưa có mặt hàng nào để thanh toán.');
            searchInputRef.current?.focus();
            return;
        }
        if (paidValue < payable) {
            toast.error(
                'Số tiền khách thanh toán chưa đủ so với tổng cần trả.',
            );
            return;
        }
        const rows = activeInvoice.items.map((line) => ({
            thuoc_id: line.product.id,
            tonkho_id: line.product.batches.find(
                (batch) => batch.soLo === line.soLo,
            )?.id,
            soluong: parseStockQuantity(line.soLuong),
            huongdan: line.huongDan,
        }));
        if (rows.some((line) => line.soluong === null)) {
            toast.error(
                'Nhập số lượng lớn hơn 0, tối đa 3 chữ số thập phân (ví dụ 2 hoặc 2,5).',
            );
            return;
        }
        if (rows.some((line) => !line.tonkho_id)) {
            toast.error('Vui lòng chọn lô thuốc cho tất cả các dòng.');
            return;
        }

        operation.current = true;
        setPaying(true);
        const draftId = activeInvoice.id;
        const input = {
            khachhang: activeInvoice.customer,
            cuahang: storeName,
            quay: counterName,
            hinhthuc: activeInvoice.paymentMethod,
            chedo_in: activeInvoice.printMode,
            ghichu: activeInvoice.note,
            giamgia: discountNum.toFixed(2),
            tien_nhan: paidValue.toFixed(2),
            thanh_tien: payable.toFixed(2),
            rows,
        };
        const key = pending.current.get(draftId) ?? crypto.randomUUID();
        pending.current.set(draftId, key);

        const printTab =
            activeInvoice.printMode === 'Không in'
                ? null
                : window.open('about:blank', '_blank');
        if (printTab) printTab.opener = null;

        try {
            const sale = await hisRequest<CompletedSale>(`${saleUrl}/hoa-don`, {
                method: 'POST',
                body: JSON.stringify({ ...input, key }),
            });
            setCompletedSales((current) => [
                sale,
                ...current.filter((entry) => entry.id !== sale.id),
            ]);
            closeInvoiceTab(draftId);
            if (printTab)
                printTab.location.replace(`${saleUrl}/hoa-don/${sale.id}/in`);
            toast.success(
                sale.cancelled
                    ? `Hóa đơn ${sale.code} đã được hủy.`
                    : `Đã thanh toán ${sale.code}.`,
            );
        } catch (error) {
            printTab?.close();
            toast.error((error as Error).message);
        } finally {
            try {
                await refreshStock();
            } catch {
                toast.error('Chưa tải lại được số lượng tồn kho.');
            }
            operation.current = false;
            setPaying(false);
        }
    }

    async function cancelSale(sale: CompletedSale) {
        if (
            operation.current ||
            sale.cancelled ||
            !window.confirm(
                `Hủy hóa đơn ${sale.code} và hoàn thuốc về các lô đã bán?`,
            )
        )
            return;
        operation.current = true;
        setCancelling(true);
        try {
            await hisRequest(`${saleUrl}/hoa-don/${sale.id}/huy`, {
                method: 'PATCH',
            });
            setCompletedSales((current) =>
                current.map((entry) =>
                    entry.id === sale.id
                        ? { ...entry, cancelled: true }
                        : entry,
                ),
            );
            toast.success(`Đã hủy ${sale.code} và hoàn tồn kho.`);
            await refreshStock();
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            operation.current = false;
            setCancelling(false);
        }
    }

    const todayLabel = new Date().toLocaleDateString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
    });

    return (
        <div className="pos-root">
            {/* Top POS Bar: Drug Search (F3) + Store/Counter + Shift History */}
            <div className="pos-topbar">
                <div className="pos-search-wrap" ref={searchBoxRef}>
                    <Search
                        size={16}
                        className="pos-search-icon"
                        aria-hidden="true"
                    />
                    <input
                        ref={searchInputRef}
                        type="text"
                        className="pos-search-input"
                        role="combobox"
                        aria-label="Tìm mặt hàng theo mã, tên thuốc hoặc mã vạch"
                        aria-expanded={searchOpen}
                        aria-controls={listboxId}
                        aria-autocomplete="list"
                        placeholder="Tìm mặt hàng (F3) — nhập mã thuốc, tên thuốc hoặc quét mã vạch…"
                        value={searchQuery}
                        onFocus={() => setSearchOpen(true)}
                        onChange={(e) => {
                            setSearchQuery(e.target.value);
                            setSearchOpen(true);
                            setHighlightIndex(0);
                        }}
                        onKeyDown={handleSearchKeyDown}
                    />
                    <Barcode
                        size={18}
                        className="pos-barcode-icon"
                        aria-hidden="true"
                    />

                    {searchOpen && (
                        <div
                            id={listboxId}
                            role="listbox"
                            className="pos-dropdown"
                        >
                            {filteredProducts.length > 0 ? (
                                filteredProducts.map((product, idx) => (
                                    <button
                                        key={product.id}
                                        type="button"
                                        role="option"
                                        aria-selected={idx === highlightIndex}
                                        className={
                                            idx === highlightIndex
                                                ? 'pos-dropdown-item is-highlighted'
                                                : 'pos-dropdown-item'
                                        }
                                        onMouseEnter={() =>
                                            setHighlightIndex(idx)
                                        }
                                        onMouseDown={(e) => {
                                            e.preventDefault();
                                            addProductToInvoice(product);
                                        }}
                                    >
                                        <div className="pos-dropdown-item__main">
                                            <strong>{product.tenHang}</strong>
                                            <span>
                                                {product.maHang}
                                                {product.barcode
                                                    ? ` · ${product.barcode}`
                                                    : ''}{' '}
                                                · Tồn: {product.tonKho}{' '}
                                                {product.donVi} · Lô{' '}
                                                {product.batches[0].soLo}
                                            </span>
                                        </div>
                                        <span className="pos-dropdown-item__price">
                                            {moneyFormat.format(product.giaBan)}
                                            đ
                                        </span>
                                    </button>
                                ))
                            ) : (
                                <div className="pos-dropdown-empty">
                                    Không tìm thấy mặt hàng phù hợp.
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="pos-topbar-meta">
                    <label className="pos-meta-select">
                        <span>Cửa hàng</span>
                        <select
                            className="pos-select"
                            value={storeName}
                            disabled={paying || cancelling}
                            onChange={(e) => setStoreName(e.target.value)}
                        >
                            <option value="Nhà thuốc Phòng khám">
                                Nhà thuốc Phòng khám
                            </option>
                            <option value="Kho cấp phát ngoại trú">
                                Kho cấp phát ngoại trú
                            </option>
                        </select>
                    </label>
                    <label className="pos-meta-select">
                        <span>Quầy thu</span>
                        <select
                            className="pos-select"
                            value={counterName}
                            disabled={paying || cancelling}
                            onChange={(e) => setCounterName(e.target.value)}
                        >
                            <option value="Quầy thu 01">Quầy thu 01</option>
                            <option value="Quầy thu 02">Quầy thu 02</option>
                        </select>
                    </label>
                    <button
                        type="button"
                        className="pos-btn pos-btn--outline"
                        onClick={() => setHistoryOpen(true)}
                    >
                        <ReceiptText size={15} aria-hidden="true" />
                        <span>Hóa đơn trong ca ({completedSales.length})</span>
                    </button>
                </div>
            </div>

            {/* Main 2-Column POS Body */}
            <div className="pos-body">
                {/* LEFT COLUMN: Invoice Tabs + Cart Table */}
                <section
                    className="pos-cart-card"
                    aria-label="Chi tiết hóa đơn bán thuốc"
                >
                    <div
                        className="pos-invoice-tabs"
                        role="tablist"
                        aria-label="Danh sách hóa đơn đang mở"
                    >
                        {invoices.map((inv) => (
                            <div
                                key={inv.id}
                                role="tab"
                                aria-selected={inv.id === activeInvoice.id}
                                className={
                                    inv.id === activeInvoice.id
                                        ? 'pos-inv-tab is-active'
                                        : 'pos-inv-tab'
                                }
                                onClick={() => {
                                    if (!operation.current) setActiveId(inv.id);
                                }}
                            >
                                <span>{inv.label}</span>
                                {inv.items.length > 0 && (
                                    <span className="pos-inv-count">
                                        {inv.items.length}
                                    </span>
                                )}
                                <button
                                    type="button"
                                    className="pos-inv-close"
                                    aria-label={`Đóng ${inv.label}`}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (!operation.current)
                                            closeInvoiceTab(inv.id);
                                    }}
                                >
                                    <X size={13} aria-hidden="true" />
                                </button>
                            </div>
                        ))}
                        <button
                            type="button"
                            className="pos-inv-add"
                            aria-label="Thêm hóa đơn mới"
                            title="Mở thêm hóa đơn song song"
                            disabled={paying || cancelling}
                            onClick={addInvoiceTab}
                        >
                            <Plus size={16} aria-hidden="true" />
                        </button>
                    </div>

                    <div
                        className="pos-table-scroll"
                        role="region"
                        aria-label="Danh sách thuốc trong hóa đơn"
                        tabIndex={0}
                    >
                        <table className="pos-table">
                            <thead>
                                <tr>
                                    <th scope="col" style={{ width: '48px' }}>
                                        STT
                                    </th>
                                    <th
                                        scope="col"
                                        style={{
                                            width: '48px',
                                            textAlign: 'center',
                                        }}
                                    >
                                        Xóa
                                    </th>
                                    <th
                                        scope="col"
                                        style={{ minWidth: '100px' }}
                                    >
                                        Mã hàng
                                    </th>
                                    <th
                                        scope="col"
                                        style={{ minWidth: '280px' }}
                                    >
                                        Tên hàng
                                    </th>
                                    <th
                                        scope="col"
                                        className="is-num"
                                        style={{ width: '92px' }}
                                    >
                                        SL tồn kho
                                    </th>
                                    <th
                                        scope="col"
                                        style={{ minWidth: '190px' }}
                                    >
                                        Lô SX - Ngày hết hạn
                                    </th>
                                    <th
                                        scope="col"
                                        className="is-num"
                                        style={{ width: '112px' }}
                                    >
                                        Số lượng bán
                                    </th>
                                    <th
                                        scope="col"
                                        className="is-num"
                                        style={{ width: '105px' }}
                                    >
                                        Đơn giá
                                    </th>
                                    <th
                                        scope="col"
                                        className="is-num"
                                        style={{ width: '125px' }}
                                    >
                                        Thành tiền
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {activeInvoice.items.map((line, index) => (
                                    <tr key={line.lineKey}>
                                        <td>{index + 1}</td>
                                        <td style={{ textAlign: 'center' }}>
                                            <button
                                                type="button"
                                                className="pos-row-remove"
                                                aria-label={`Xóa ${line.product.tenHang}`}
                                                onClick={() =>
                                                    updateInvoice((inv) => ({
                                                        ...inv,
                                                        items: inv.items.filter(
                                                            (x) =>
                                                                x.lineKey !==
                                                                line.lineKey,
                                                        ),
                                                    }))
                                                }
                                            >
                                                <X
                                                    size={15}
                                                    aria-hidden="true"
                                                />
                                            </button>
                                        </td>
                                        <td className="pos-code">
                                            {line.product.maHang}
                                        </td>
                                        <td>
                                            <div className="pos-item-title">
                                                <span>
                                                    {line.product.tenHang}
                                                </span>
                                                <span className="pos-unit-pill">
                                                    {line.product.donVi}
                                                </span>
                                            </div>
                                            <input
                                                type="text"
                                                className="pos-usage-input"
                                                placeholder="Hướng dẫn sử dụng thuốc:"
                                                aria-label={`Hướng dẫn sử dụng ${line.product.tenHang}`}
                                                value={line.huongDan}
                                                onChange={(e) =>
                                                    updateInvoice((inv) => ({
                                                        ...inv,
                                                        items: inv.items.map(
                                                            (x) =>
                                                                x.lineKey ===
                                                                line.lineKey
                                                                    ? {
                                                                          ...x,
                                                                          huongDan:
                                                                              e
                                                                                  .target
                                                                                  .value,
                                                                      }
                                                                    : x,
                                                        ),
                                                    }))
                                                }
                                            />
                                        </td>
                                        <td className="is-num">
                                            {line.product.tonKho}
                                        </td>
                                        <td>
                                            <select
                                                className="pos-batch-select"
                                                aria-label={`Chọn lô cho ${line.product.tenHang}`}
                                                value={line.soLo}
                                                onChange={(e) => {
                                                    const chosen =
                                                        line.product.batches.find(
                                                            (b) =>
                                                                b.soLo ===
                                                                e.target.value,
                                                        );
                                                    if (!chosen) return;
                                                    updateInvoice((inv) => ({
                                                        ...inv,
                                                        items: inv.items.map(
                                                            (x) =>
                                                                x.lineKey ===
                                                                line.lineKey
                                                                    ? {
                                                                          ...x,
                                                                          soLo: chosen.soLo,
                                                                          hanDung:
                                                                              chosen.hanDung,
                                                                      }
                                                                    : x,
                                                        ),
                                                    }));
                                                }}
                                            >
                                                {line.product.batches.map(
                                                    (b) => (
                                                        <option
                                                            key={b.soLo}
                                                            value={b.soLo}
                                                        >
                                                            Lô {b.soLo} · NHH{' '}
                                                            {b.hanDung}
                                                        </option>
                                                    ),
                                                )}
                                            </select>
                                        </td>
                                        <td className="is-num">
                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                className="pos-qty-input"
                                                aria-label={`Số lượng bán ${line.product.tenHang}`}
                                                value={line.soLuong}
                                                aria-invalid={
                                                    parseStockQuantity(
                                                        line.soLuong,
                                                    ) === null
                                                }
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    updateInvoice((inv) => ({
                                                        ...inv,
                                                        items: inv.items.map(
                                                            (x) =>
                                                                x.lineKey ===
                                                                line.lineKey
                                                                    ? {
                                                                          ...x,
                                                                          soLuong:
                                                                              val,
                                                                      }
                                                                    : x,
                                                        ),
                                                    }));
                                                }}
                                            />
                                        </td>
                                        <td className="is-num">
                                            <span className="pos-price-chip">
                                                {moneyFormat.format(
                                                    line.donGia,
                                                )}
                                            </span>
                                        </td>
                                        <td className="is-num">
                                            <div className="pos-line-total">
                                                <strong>
                                                    {moneyFormat.format(
                                                        lineTotal(
                                                            parseStockQuantity(
                                                                line.soLuong,
                                                            ) ?? 0,
                                                            line.donGia,
                                                        ),
                                                    )}
                                                </strong>
                                                <button
                                                    type="button"
                                                    className="pos-line-dup"
                                                    title="Thêm dòng cùng thuốc (chọn lô khác)"
                                                    aria-label={`Thêm dòng mới cho ${line.product.tenHang}`}
                                                    onClick={() =>
                                                        addProductToInvoice(
                                                            line.product,
                                                            true,
                                                        )
                                                    }
                                                >
                                                    <Plus
                                                        size={14}
                                                        aria-hidden="true"
                                                    />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {activeInvoice.items.length === 0 && (
                                    <tr>
                                        <td colSpan={9} className="pos-empty">
                                            Chưa có thuốc trong hóa đơn. Nhấn{' '}
                                            <strong>F3</strong> hoặc gõ tên/mã
                                            thuốc phía trên để thêm.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>

                {/* RIGHT COLUMN: Thanh toán hóa đơn */}
                <aside
                    className="pos-checkout-card"
                    aria-label={`Thanh toán ${activeInvoice.label}`}
                >
                    <header className="pos-checkout-header">
                        <h2>Thanh toán {activeInvoice.label.toLowerCase()}</h2>
                        <div className="pos-print-select">
                            <Printer size={14} aria-hidden="true" />
                            <select
                                className="pos-select"
                                aria-label="Chế độ in hóa đơn"
                                value={activeInvoice.printMode}
                                onChange={(e) =>
                                    updateInvoice((inv) => ({
                                        ...inv,
                                        printMode: e.target
                                            .value as InvoiceTab['printMode'],
                                    }))
                                }
                            >
                                <option value="In trên giấy in nhiệt">
                                    In trên giấy in nhiệt
                                </option>
                                <option value="In khổ A5">In khổ A5</option>
                                <option value="Không in">Không in</option>
                            </select>
                        </div>
                    </header>

                    <div className="pos-checkout-body">
                        <div className="pos-checkout-meta">
                            <span className="pos-meta-pill">
                                <User size={14} aria-hidden="true" />
                                <span>Dược sĩ bán hàng</span>
                            </span>
                            <span className="pos-meta-pill">
                                <Calendar size={14} aria-hidden="true" />
                                <span>{todayLabel}</span>
                            </span>
                        </div>

                        <div className="pos-customer-box">
                            <input
                                ref={customerInputRef}
                                type="text"
                                className="pos-customer-input"
                                placeholder="Tìm khách hàng (F4) — để trống là Khách lẻ"
                                aria-label="Tìm hoặc nhập tên khách hàng"
                                value={activeInvoice.customer}
                                onChange={(e) =>
                                    updateInvoice((inv) => ({
                                        ...inv,
                                        customer: e.target.value,
                                    }))
                                }
                            />
                            <button
                                type="button"
                                className="pos-customer-add"
                                title="Điền nhanh Khách lẻ"
                                aria-label="Điền nhanh Khách lẻ"
                                onClick={() =>
                                    updateInvoice((inv) => ({
                                        ...inv,
                                        customer: 'Khách lẻ',
                                    }))
                                }
                            >
                                <UserPlus size={15} aria-hidden="true" />
                            </button>
                        </div>

                        <div className="pos-summary-list">
                            <div className="pos-summary-row">
                                <span className="pos-summary-label">
                                    Tổng tiền hàng
                                    <span className="pos-qty-badge">
                                        {quantityFormat.format(totalQty)}
                                    </span>
                                </span>
                                <span className="pos-summary-val">
                                    {moneyFormat.format(subTotal)}
                                </span>
                            </div>

                            <div className="pos-summary-row">
                                <label
                                    htmlFor="pos-discount"
                                    className="pos-summary-label"
                                >
                                    KM trực tiếp
                                </label>
                                <input
                                    id="pos-discount"
                                    type="number"
                                    min="0"
                                    max={subTotal}
                                    className="pos-money-input"
                                    value={activeInvoice.discount}
                                    onChange={(e) =>
                                        updateInvoice((inv) => ({
                                            ...inv,
                                            discount: e.target.value,
                                        }))
                                    }
                                />
                            </div>

                            <div className="pos-summary-row pos-summary-row--total">
                                <span className="pos-summary-label">
                                    Khách cần trả
                                </span>
                                <span className="pos-summary-total">
                                    {moneyFormat.format(payable)}đ
                                </span>
                            </div>

                            <div className="pos-summary-row">
                                <label
                                    htmlFor="pos-paid"
                                    className="pos-summary-label"
                                >
                                    Khách thanh toán
                                </label>
                                <input
                                    id="pos-paid"
                                    type="number"
                                    min="0"
                                    className="pos-money-input pos-money-input--strong"
                                    value={
                                        activeInvoice.paidManual ??
                                        String(payable)
                                    }
                                    onChange={(e) =>
                                        updateInvoice((inv) => ({
                                            ...inv,
                                            paidManual: e.target.value,
                                        }))
                                    }
                                />
                            </div>

                            <div className="pos-summary-row">
                                <label
                                    htmlFor="pos-method"
                                    className="pos-summary-label"
                                >
                                    Hình thức thanh toán
                                </label>
                                <select
                                    id="pos-method"
                                    className="pos-select pos-method-select"
                                    value={activeInvoice.paymentMethod}
                                    onChange={(e) =>
                                        updateInvoice((inv) => ({
                                            ...inv,
                                            paymentMethod: e.target
                                                .value as InvoiceTab['paymentMethod'],
                                        }))
                                    }
                                >
                                    <option value="Tiền mặt">Tiền mặt</option>
                                    <option value="Chuyển khoản (QR)">
                                        Chuyển khoản (QR)
                                    </option>
                                    <option value="Thẻ ngân hàng">
                                        Thẻ ngân hàng
                                    </option>
                                </select>
                            </div>

                            <div className="pos-summary-row">
                                <span className="pos-summary-label">
                                    Tiền thừa trả khách
                                </span>
                                <span
                                    className={
                                        changeAmount < 0
                                            ? 'pos-summary-val is-negative'
                                            : 'pos-summary-val'
                                    }
                                >
                                    {moneyFormat.format(changeAmount)}
                                </span>
                            </div>
                        </div>

                        <textarea
                            className="pos-note"
                            rows={2}
                            placeholder="Ghi chú hóa đơn…"
                            aria-label="Ghi chú hóa đơn"
                            value={activeInvoice.note}
                            onChange={(e) =>
                                updateInvoice((inv) => ({
                                    ...inv,
                                    note: e.target.value,
                                }))
                            }
                        />

                        <button
                            type="button"
                            className="pos-checkout-btn"
                            disabled={
                                !activeInvoice.items.length ||
                                paying ||
                                cancelling
                            }
                            aria-busy={paying}
                            onClick={handleCheckout}
                        >
                            {paying && <Spinner aria-hidden="true" />}
                            <span>
                                {paying
                                    ? 'Đang thanh toán…'
                                    : 'Thanh toán (F9)'}
                            </span>
                        </button>
                    </div>
                </aside>
            </div>

            {/* Completed Sales Dialog */}
            <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Hóa đơn đã bán trong ca</DialogTitle>
                        <DialogDescription>
                            Danh sách các hóa đơn vừa thanh toán tại {storeName}{' '}
                            ({counterName}).
                        </DialogDescription>
                    </DialogHeader>
                    <div className="pos-table-scroll">
                        <table className="pos-table">
                            <thead>
                                <tr>
                                    <th scope="col">Mã HĐ</th>
                                    <th scope="col">Thời gian</th>
                                    <th scope="col">Khách hàng</th>
                                    <th scope="col" className="is-num">
                                        SL
                                    </th>
                                    <th scope="col">Hình thức</th>
                                    <th scope="col" className="is-num">
                                        Tổng tiền
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {completedSales.map((sale) => (
                                    <tr key={sale.code}>
                                        <td className="pos-code">
                                            <a
                                                href={`${saleUrl}/hoa-don/${sale.id}/in`}
                                                target="_blank"
                                                rel="noopener"
                                                title="Xem bản in"
                                            >
                                                {sale.code}
                                            </a>
                                        </td>
                                        <td>{sale.time}</td>
                                        <td>{sale.customer}</td>
                                        <td className="is-num">
                                            {sale.itemCount}
                                        </td>
                                        <td>{sale.paymentMethod}</td>
                                        <td className="is-num">
                                            <strong>
                                                {moneyFormat.format(sale.total)}
                                                đ
                                            </strong>
                                            <div>
                                                {sale.cancelled ? (
                                                    'Đã hủy'
                                                ) : (
                                                    <button
                                                        type="button"
                                                        className="pos-btn pos-btn--outline"
                                                        disabled={
                                                            cancelling || paying
                                                        }
                                                        onClick={() =>
                                                            void cancelSale(
                                                                sale,
                                                            )
                                                        }
                                                    >
                                                        Hủy đơn
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {completedSales.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="pos-empty">
                                            Chưa có hóa đơn nào hoàn tất trong
                                            ca này.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
