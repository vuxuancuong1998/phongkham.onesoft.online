import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
    ArrowUpDown,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Filter,
    Lock,
    Pencil,
    RefreshCw,
    RotateCcw,
    Search,
    Unlock,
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
import { moneyFormat, quantityFormat } from './drug-catalog/types';
import '../../../../css/his-stock.css';

type StockBatch = {
    id: number;
    maThuoc: string;
    tenThuoc: string;
    hoatChat: string;
    hamLuong: string;
    hangSanXuat: string;
    nuocSanXuat: string;
    nhomThuoc: string;
    donVi: string;
    tonKho: number;
    giaBan: number | null;
    soLo: string;
    hanDung: string; // YYYY-MM-DD
    quyCach: string;
    maVach: string;
    soDangKy: string;
    daKhoa: boolean;
};

type ExpiryLevel = 'expired' | 'danger' | 'warning' | 'notice' | 'ok';

const stockUrl = '/his/duoc/ton-kho';

function getDaysRemaining(isoDate: string): number {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(`${isoDate}T00:00:00`);
    return Math.ceil(
        (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
    );
}

function getExpiryMeta(isoDate: string): {
    days: number;
    level: ExpiryLevel;
    label: string;
} {
    const days = getDaysRemaining(isoDate);
    if (days < 0) return { days, level: 'expired', label: 'Hết hạn' };
    if (days <= 89) return { days, level: 'danger', label: `Còn ${days} ngày` };
    if (days <= 179)
        return { days, level: 'warning', label: `Còn ${days} ngày` };
    if (days <= 364)
        return { days, level: 'notice', label: `Còn ${days} ngày` };
    return { days, level: 'ok', label: `Còn ${days} ngày` };
}

function formatDateVi(isoDate: string): string {
    const [y, m, d] = isoDate.split('-');
    return y && m && d ? `${d}/${m}/${y}` : isoDate;
}

type ColumnKey =
    | 'maThuoc'
    | 'tenThuoc'
    | 'hoatChat'
    | 'hamLuong'
    | 'hangSanXuat'
    | 'nuocSanXuat'
    | 'nhomThuoc'
    | 'donVi'
    | 'tonKho'
    | 'giaBan'
    | 'soLo'
    | 'hanDung'
    | 'canhBao'
    | 'quyCach'
    | 'maVach'
    | 'soDangKy';

const COLUMNS: {
    key: ColumnKey;
    label: string;
    numeric?: boolean;
    width?: string;
}[] = [
    { key: 'maThuoc', label: 'Mã thuốc', width: '115px' },
    { key: 'tenThuoc', label: 'Tên thuốc', width: '210px' },
    { key: 'hoatChat', label: 'Hoạt chất', width: '220px' },
    { key: 'hamLuong', label: 'Hàm lượng', width: '105px' },
    { key: 'hangSanXuat', label: 'Hãng sản xuất', width: '140px' },
    { key: 'nuocSanXuat', label: 'Nước sản xuất', width: '110px' },
    { key: 'nhomThuoc', label: 'Nhóm thuốc', width: '130px' },
    { key: 'donVi', label: 'Đơn vị', width: '80px' },
    { key: 'tonKho', label: 'Tồn kho', numeric: true, width: '90px' },
    { key: 'giaBan', label: 'Giá bán', numeric: true, width: '105px' },
    { key: 'soLo', label: 'Số lô', width: '105px' },
    { key: 'hanDung', label: 'Hạn dùng', width: '105px' },
    { key: 'canhBao', label: 'Cảnh báo hạn SD', width: '130px' },
    { key: 'quyCach', label: 'Quy cách', width: '130px' },
    { key: 'maVach', label: 'Mã vạch', width: '130px' },
    { key: 'soDangKy', label: 'Số đăng ký', width: '145px' },
];

export function Stock() {
    const [rows, setRows] = useState<StockBatch[]>([]);
    const [filterOpen, setFilterOpen] = useState(true);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const loadRows = useCallback(async (signal?: AbortSignal) => {
        const updated = await hisRequest<StockBatch[]>(stockUrl, { signal });
        setRows(updated);
        return updated;
    }, []);
    useEffect(() => {
        const controller = new AbortController();
        loadRows(controller.signal).catch((error: Error) => {
            if (!controller.signal.aborted) toast.error(error.message);
        });
        return () => controller.abort();
    }, [loadRows]);

    const stockGroups = useMemo(
        () => [...new Set(rows.map((row) => row.nhomThuoc))].sort(),
        [rows],
    );

    // Top filters
    const [drugKeyword, setDrugKeyword] = useState('');
    const [ingredient, setIngredient] = useState('');
    const [groupFilter, setGroupFilter] = useState('');
    const [qtyFilter, setQtyFilter] = useState('');
    const [expiryFilter, setExpiryFilter] = useState('');
    const [lockedOnly, setLockedOnly] = useState(false);

    // Table controls
    const [quickSearch, setQuickSearch] = useState('');
    const [colFilters, setColFilters] = useState<
        Partial<Record<ColumnKey, string>>
    >({});
    const [sortKey, setSortKey] = useState<ColumnKey | null>(null);
    const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
    const [pageSize, setPageSize] = useState(25);
    const [page, setPage] = useState(1);

    // Selection & Modals
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [editQtyOpen, setEditQtyOpen] = useState(false);
    const [newQty, setNewQty] = useState('');
    const [editReason, setEditReason] = useState('');

    const selectedRow = rows.find((r) => r.id === selectedId) ?? null;

    const activeFilterCount = [
        drugKeyword.trim(),
        ingredient.trim(),
        groupFilter,
        qtyFilter,
        expiryFilter,
        lockedOnly ? '1' : '',
    ].filter(Boolean).length;

    const filteredRows = useMemo(() => {
        const kw = drugKeyword.trim().toLowerCase();
        const ing = ingredient.trim().toLowerCase();
        const qs = quickSearch.trim().toLowerCase();

        const list = rows.filter((row) => {
            const expiry = getExpiryMeta(row.hanDung);
            if (
                kw &&
                !row.maThuoc.toLowerCase().includes(kw) &&
                !row.tenThuoc.toLowerCase().includes(kw)
            )
                return false;
            if (ing && !row.hoatChat.toLowerCase().includes(ing)) return false;
            if (groupFilter && row.nhomThuoc !== groupFilter) return false;
            if (lockedOnly && !row.daKhoa) return false;

            if (qtyFilter === 'gt0' && row.tonKho <= 0) return false;
            if (qtyFilter === 'low' && (row.tonKho <= 0 || row.tonKho > 20))
                return false;
            if (qtyFilter === 'zero' && row.tonKho !== 0) return false;

            if (expiryFilter === 'expired' && expiry.level !== 'expired')
                return false;
            if (expiryFilter === '0-89' && expiry.level !== 'danger')
                return false;
            if (expiryFilter === '90-179' && expiry.level !== 'warning')
                return false;
            if (expiryFilter === '180-364' && expiry.level !== 'notice')
                return false;
            if (expiryFilter === '365+' && expiry.level !== 'ok') return false;

            if (qs) {
                const haystack = [
                    row.maThuoc,
                    row.tenThuoc,
                    row.hoatChat,
                    row.soLo,
                    row.maVach,
                    row.soDangKy,
                    row.hangSanXuat,
                ]
                    .join(' ')
                    .toLowerCase();
                if (!haystack.includes(qs)) return false;
            }

            for (const [key, raw] of Object.entries(colFilters)) {
                const q = raw?.trim().toLowerCase();
                if (!q) continue;
                const val =
                    key === 'canhBao'
                        ? expiry.label.toLowerCase()
                        : key === 'hanDung'
                          ? formatDateVi(row.hanDung).toLowerCase()
                          : String(
                                row[key as keyof StockBatch] ?? '',
                            ).toLowerCase();
                if (!val.includes(q)) return false;
            }
            return true;
        });

        if (!sortKey) return list;

        return [...list].sort((a, b) => {
            let cmp = 0;
            if (sortKey === 'tonKho' || sortKey === 'giaBan') {
                cmp = (a[sortKey] ?? -1) - (b[sortKey] ?? -1);
            } else if (sortKey === 'canhBao') {
                cmp = getDaysRemaining(a.hanDung) - getDaysRemaining(b.hanDung);
            } else {
                cmp = String(a[sortKey] ?? '').localeCompare(
                    String(b[sortKey] ?? ''),
                    'vi',
                );
            }
            return sortDir === 'asc' ? cmp : -cmp;
        });
    }, [
        rows,
        drugKeyword,
        ingredient,
        groupFilter,
        qtyFilter,
        expiryFilter,
        lockedOnly,
        quickSearch,
        colFilters,
        sortKey,
        sortDir,
    ]);

    const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
    const currentPage = Math.min(page, totalPages);
    const startIndex = (currentPage - 1) * pageSize;
    const pageRows = filteredRows.slice(startIndex, startIndex + pageSize);

    function toggleSort(key: ColumnKey) {
        if (sortKey === key) {
            setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortKey(key);
            setSortDir('asc');
        }
    }

    function resetFilters() {
        setDrugKeyword('');
        setIngredient('');
        setGroupFilter('');
        setQtyFilter('');
        setExpiryFilter('');
        setLockedOnly(false);
        setQuickSearch('');
        setColFilters({});
        setPage(1);
        toast.info('Đã đặt lại toàn bộ bộ lọc.');
    }

    async function handleRefresh() {
        if (loading || saving) return;
        setLoading(true);
        try {
            const updated = await loadRows();
            toast.success(`Đã tải lại ${updated.length} lô thuốc tồn kho.`);
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setLoading(false);
        }
    }

    function openEditQty() {
        if (!selectedRow) return;
        setNewQty(String(selectedRow.tonKho));
        setEditReason('');
        setEditQtyOpen(true);
    }

    async function handleSaveQty(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!selectedRow || saving || loading) return;
        setSaving(true);
        try {
            await hisRequest(`${stockUrl}/${selectedRow.id}`, {
                method: 'PATCH',
                body: JSON.stringify({
                    soluong: newQty,
                    ton_hien_tai: selectedRow.tonKho,
                    lydo: editReason,
                }),
            });
            setEditQtyOpen(false);
            toast.success('Đã cập nhật số lượng tồn kho.');
            await loadRows();
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setSaving(false);
        }
    }

    async function handleToggleLock() {
        if (!selectedRow || saving || loading) return;
        const nextLocked = !selectedRow.daKhoa;
        setSaving(true);
        try {
            await hisRequest(`${stockUrl}/${selectedRow.id}/trang-thai`, {
                method: 'PATCH',
                body: JSON.stringify({ da_khoa: nextLocked }),
            });
            toast.success(
                nextLocked ? 'Đã khóa lô thuốc.' : 'Đã mở khóa lô thuốc.',
            );
            await loadRows();
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="st-root">
            {/* Top Bar: Left = Collapsible Filter Toggle, Right = Persistent Action Buttons */}
            <div className="st-top-bar">
                <button
                    type="button"
                    className="st-filter-toggle"
                    aria-expanded={filterOpen}
                    aria-controls="st-filter-panel"
                    onClick={() => setFilterOpen((prev) => !prev)}
                >
                    <Filter size={16} aria-hidden="true" />
                    <span>Bộ lọc tra cứu thuốc tồn kho</span>
                    {activeFilterCount > 0 && (
                        <span className="st-filter-badge">
                            {activeFilterCount}
                        </span>
                    )}
                    <ChevronDown
                        size={16}
                        className={
                            filterOpen ? 'st-chevron is-open' : 'st-chevron'
                        }
                        aria-hidden="true"
                    />
                </button>

                <div
                    className="st-top-actions"
                    role="toolbar"
                    aria-label="Thao tác tồn kho"
                >
                    <button
                        type="button"
                        className="st-btn st-btn--outline-primary"
                        disabled={!selectedRow || saving || loading}
                        onClick={openEditQty}
                    >
                        <Pencil size={15} aria-hidden="true" />
                        <span>Sửa số lượng tồn</span>
                    </button>
                    <button
                        type="button"
                        className={
                            selectedRow?.daKhoa
                                ? 'st-btn st-btn--primary'
                                : 'st-btn st-btn--warn'
                        }
                        disabled={!selectedRow || saving || loading}
                        onClick={handleToggleLock}
                    >
                        {selectedRow?.daKhoa ? (
                            <Unlock size={15} aria-hidden="true" />
                        ) : (
                            <Lock size={15} aria-hidden="true" />
                        )}
                        <span>
                            {selectedRow?.daKhoa
                                ? 'Mở khóa thuốc'
                                : 'Khóa thuốc'}
                        </span>
                    </button>
                    <button
                        type="button"
                        className="st-btn st-btn--outline-primary"
                        disabled={loading}
                        aria-busy={loading}
                        onClick={handleRefresh}
                    >
                        {loading ? (
                            <Spinner aria-hidden="true" />
                        ) : (
                            <RefreshCw size={15} aria-hidden="true" />
                        )}
                        <span>{loading ? 'Đang tải…' : 'Lấy dữ liệu'}</span>
                    </button>
                    <button
                        type="button"
                        className="st-btn"
                        onClick={resetFilters}
                    >
                        <RotateCcw size={15} aria-hidden="true" />
                        <span>Đặt lại lọc</span>
                    </button>
                </div>
            </div>

            {/* Collapsible Filter Panel */}
            {filterOpen && (
                <section
                    id="st-filter-panel"
                    className="st-filter-panel"
                    aria-label="Bộ lọc tra cứu thuốc tồn kho"
                >
                    <div className="st-filter-grid">
                        <label className="st-field">
                            <span className="st-label">Thuốc / vật tư</span>
                            <input
                                type="search"
                                className="st-input"
                                placeholder="Nhập tên hoặc mã thuốc"
                                value={drugKeyword}
                                onChange={(e) => {
                                    setDrugKeyword(e.target.value);
                                    setPage(1);
                                }}
                            />
                        </label>
                        <label className="st-field">
                            <span className="st-label">Hoạt chất</span>
                            <input
                                type="search"
                                className="st-input"
                                placeholder="Nhập hoạt chất"
                                value={ingredient}
                                onChange={(e) => {
                                    setIngredient(e.target.value);
                                    setPage(1);
                                }}
                            />
                        </label>
                        <label className="st-field">
                            <span className="st-label">Nhóm thuốc</span>
                            <select
                                className="st-select"
                                value={groupFilter}
                                onChange={(e) => {
                                    setGroupFilter(e.target.value);
                                    setPage(1);
                                }}
                            >
                                <option value="">Tất cả nhóm</option>
                                {stockGroups.map((g) => (
                                    <option key={g} value={g}>
                                        {g}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="st-field">
                            <span className="st-label">Số lượng tồn</span>
                            <select
                                className="st-select"
                                value={qtyFilter}
                                onChange={(e) => {
                                    setQtyFilter(e.target.value);
                                    setPage(1);
                                }}
                            >
                                <option value="">Tất cả</option>
                                <option value="gt0">Còn hàng (&gt; 0)</option>
                                <option value="low">Sắp hết (1 - 20)</option>
                                <option value="zero">Hết hàng (= 0)</option>
                            </select>
                        </label>
                        <label className="st-field">
                            <span className="st-label">Hạn sử dụng</span>
                            <select
                                className="st-select"
                                value={expiryFilter}
                                onChange={(e) => {
                                    setExpiryFilter(e.target.value);
                                    setPage(1);
                                }}
                            >
                                <option value="">Tất cả hạn dùng</option>
                                <option value="expired">Đã hết hạn</option>
                                <option value="0-89">0 - 89 ngày</option>
                                <option value="90-179">90 - 179 ngày</option>
                                <option value="180-364">180 - 364 ngày</option>
                                <option value="365+">Trên 365 ngày</option>
                            </select>
                        </label>
                        <div className="st-field st-field--checkbox">
                            <label className="st-check">
                                <input
                                    type="checkbox"
                                    checked={lockedOnly}
                                    onChange={(e) => {
                                        setLockedOnly(e.target.checked);
                                        setPage(1);
                                    }}
                                />
                                <span>Chỉ hiển thị thuốc đã khóa</span>
                            </label>
                        </div>
                    </div>
                </section>
            )}

            {/* Legend & Selection Info Strip */}
            <div className="st-legend-bar">
                <div className="st-legend-items">
                    <span className="st-legend-title">Cảnh báo hạn SD:</span>
                    <span className="st-legend-item">
                        <i className="st-dot st-dot--notice" />
                        180-364 ngày
                    </span>
                    <span className="st-legend-item">
                        <i className="st-dot st-dot--warning" />
                        90-179 ngày
                    </span>
                    <span className="st-legend-item">
                        <i className="st-dot st-dot--danger" />
                        0-89 ngày
                    </span>
                    <span className="st-legend-item">
                        <i className="st-dot st-dot--expired" />
                        Hết hạn
                    </span>
                    <span className="st-legend-item st-legend-strike">
                        Gạch ngang: Đã khóa
                    </span>
                </div>
                <span className="st-selection-hint">
                    {selectedRow
                        ? `Đang chọn: ${selectedRow.maThuoc} — ${selectedRow.tenThuoc} (Lô ${selectedRow.soLo})`
                        : 'Chọn một dòng thuốc để thao tác.'}
                </span>
            </div>

            {/* Table Card */}
            <section className="st-card" aria-labelledby="st-table-title">
                <header className="st-card-header">
                    <h2 id="st-table-title">
                        Danh sách chi tiết thuốc vật tư tồn kho
                    </h2>
                </header>

                <div className="st-table-toolbar">
                    <label className="st-show-count">
                        <span>Hiển thị</span>
                        <select
                            className="st-select st-page-size"
                            aria-label="Số lô hiển thị mỗi trang"
                            value={pageSize}
                            onChange={(e) => {
                                setPageSize(Number(e.target.value));
                                setPage(1);
                            }}
                        >
                            <option value={10}>10</option>
                            <option value={25}>25</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                        </select>
                        <span>lô</span>
                    </label>

                    <label className="st-quick-search">
                        <span>Tìm kiếm:</span>
                        <span className="st-search-box">
                            <Search size={15} aria-hidden="true" />
                            <input
                                type="search"
                                placeholder="Nhập từ khóa tìm nhanh..."
                                value={quickSearch}
                                onChange={(e) => {
                                    setQuickSearch(e.target.value);
                                    setPage(1);
                                }}
                            />
                        </span>
                    </label>
                </div>

                <div
                    className="st-table-scroll"
                    role="region"
                    aria-label="Bảng tồn kho thuốc vật tư"
                    tabIndex={0}
                >
                    <table className="st-table">
                        <thead>
                            <tr>
                                <th scope="col" className="st-col-radio">
                                    Chọn
                                </th>
                                {COLUMNS.map((col) => (
                                    <th
                                        key={col.key}
                                        scope="col"
                                        className={
                                            col.numeric ? 'is-num' : undefined
                                        }
                                        style={{ minWidth: col.width }}
                                        aria-sort={
                                            sortKey === col.key
                                                ? sortDir === 'asc'
                                                    ? 'ascending'
                                                    : 'descending'
                                                : 'none'
                                        }
                                    >
                                        <button
                                            type="button"
                                            className="st-sort-btn"
                                            onClick={() => toggleSort(col.key)}
                                        >
                                            <span>{col.label}</span>
                                            <ArrowUpDown
                                                size={12}
                                                aria-hidden="true"
                                            />
                                        </button>
                                    </th>
                                ))}
                            </tr>
                            <tr className="st-filter-row">
                                <th className="st-col-radio" />
                                {COLUMNS.map((col) => (
                                    <th key={col.key}>
                                        <input
                                            type="text"
                                            className="st-col-filter"
                                            placeholder="Lọc"
                                            aria-label={`Lọc theo ${col.label}`}
                                            value={colFilters[col.key] ?? ''}
                                            onChange={(e) => {
                                                setColFilters((current) => ({
                                                    ...current,
                                                    [col.key]: e.target.value,
                                                }));
                                                setPage(1);
                                            }}
                                        />
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {pageRows.map((row) => {
                                const expiry = getExpiryMeta(row.hanDung);
                                const isSelected = selectedId === row.id;
                                const rowClasses = [
                                    isSelected ? 'is-selected' : '',
                                    row.daKhoa ? 'is-locked' : '',
                                ]
                                    .filter(Boolean)
                                    .join(' ');

                                return (
                                    <tr
                                        key={row.id}
                                        className={rowClasses || undefined}
                                        onClick={() => setSelectedId(row.id)}
                                    >
                                        <td className="st-col-radio">
                                            <input
                                                type="radio"
                                                name="stock-row-select"
                                                aria-label={`Chọn ${row.tenThuoc} lô ${row.soLo}`}
                                                checked={isSelected}
                                                onChange={() =>
                                                    setSelectedId(row.id)
                                                }
                                            />
                                        </td>
                                        <td>{row.maThuoc}</td>
                                        <td>{row.tenThuoc}</td>
                                        <td className="st-cell-wrap">
                                            {row.hoatChat}
                                        </td>
                                        <td>{row.hamLuong}</td>
                                        <td>{row.hangSanXuat}</td>
                                        <td>{row.nuocSanXuat}</td>
                                        <td>{row.nhomThuoc}</td>
                                        <td>{row.donVi}</td>
                                        <td className="is-num st-qty-cell">
                                            {quantityFormat.format(row.tonKho)}
                                        </td>
                                        <td className="is-num">
                                            {row.giaBan === null
                                                ? '—'
                                                : moneyFormat.format(
                                                      row.giaBan,
                                                  )}
                                        </td>
                                        <td>{row.soLo}</td>
                                        <td>{formatDateVi(row.hanDung)}</td>
                                        <td>
                                            <span
                                                className={`st-expiry-badge st-expiry--${expiry.level}`}
                                            >
                                                {expiry.label}
                                            </span>
                                        </td>
                                        <td>{row.quyCach}</td>
                                        <td>{row.maVach}</td>
                                        <td>{row.soDangKy}</td>
                                    </tr>
                                );
                            })}
                            {pageRows.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={COLUMNS.length + 1}
                                        className="st-empty"
                                    >
                                        Không tìm thấy lô thuốc nào phù hợp với
                                        điều kiện lọc.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Footer */}
                <div className="st-pagination">
                    <span className="st-page-summary">
                        {filteredRows.length === 0
                            ? '0 / 0 lô'
                            : `Hiển thị ${startIndex + 1} – ${Math.min(startIndex + pageSize, filteredRows.length)} / ${filteredRows.length} lô`}
                    </span>
                    <div
                        className="st-page-buttons"
                        aria-label="Điều hướng trang"
                    >
                        <button
                            type="button"
                            className="st-page-btn"
                            aria-label="Trang trước"
                            disabled={currentPage <= 1}
                            onClick={() => setPage(currentPage - 1)}
                        >
                            <ChevronLeft size={15} aria-hidden="true" />
                        </button>
                        {Array.from(
                            { length: totalPages },
                            (_, i) => i + 1,
                        ).map((p) => (
                            <button
                                key={p}
                                type="button"
                                className={
                                    p === currentPage
                                        ? 'st-page-btn is-current'
                                        : 'st-page-btn'
                                }
                                aria-current={
                                    p === currentPage ? 'page' : undefined
                                }
                                onClick={() => setPage(p)}
                            >
                                {p}
                            </button>
                        ))}
                        <button
                            type="button"
                            className="st-page-btn"
                            aria-label="Trang sau"
                            disabled={currentPage >= totalPages}
                            onClick={() => setPage(currentPage + 1)}
                        >
                            <ChevronRight size={15} aria-hidden="true" />
                        </button>
                    </div>
                </div>
            </section>

            {/* Edit Stock Quantity Dialog */}
            <Dialog open={editQtyOpen} onOpenChange={setEditQtyOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Sửa số lượng tồn kho</DialogTitle>
                        <DialogDescription>
                            {selectedRow
                                ? `${selectedRow.maThuoc} — ${selectedRow.tenThuoc} (Lô ${selectedRow.soLo})`
                                : ''}
                        </DialogDescription>
                    </DialogHeader>
                    <form className="grid gap-4" onSubmit={handleSaveQty}>
                        <label className="st-field">
                            <span className="st-label">Số lượng tồn mới *</span>
                            <input
                                className="st-input"
                                type="number"
                                min="0"
                                step="0.001"
                                required
                                value={newQty}
                                onChange={(e) => setNewQty(e.target.value)}
                            />
                        </label>
                        <label className="st-field">
                            <span className="st-label">Lý do điều chỉnh</span>
                            <input
                                className="st-input"
                                type="text"
                                placeholder="Kiểm kê định kỳ, hao hụt..."
                                value={editReason}
                                onChange={(e) => setEditReason(e.target.value)}
                            />
                        </label>
                        <DialogFooter>
                            <button
                                type="button"
                                className="st-btn"
                                onClick={() => setEditQtyOpen(false)}
                            >
                                Hủy
                            </button>
                            <button
                                type="submit"
                                className="st-btn st-btn--primary"
                            >
                                Lưu số lượng
                            </button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
