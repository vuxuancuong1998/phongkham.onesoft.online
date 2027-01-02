import { useEffect, useMemo, useState } from 'react';
import {
    ChevronLeft,
    ChevronRight,
    Download,
    MoreVertical,
    Printer,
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
import { DrugDetailTab } from './drug-catalog/drug-detail-tab';
import { hisRequest } from '@/lib/his-request';
import { formatPrice, moneyFormat } from './drug-catalog/types';
import type {
    DrugCatalogItem,
    DrugGroup,
    DrugLogEntry,
} from './drug-catalog/types';
import '../../../../css/his-drug-catalog.css';

type DrugTab = 'danh-sach' | 'chi-tiet' | 'tuong-tac' | 'log' | 'lien-thong';

const TABS: { id: DrugTab; label: string }[] = [
    { id: 'danh-sach', label: 'Danh sách TVT' },
    { id: 'chi-tiet', label: 'Chi tiết thuốc vật tư' },
    { id: 'tuong-tac', label: 'Tương tác TVT' },
    { id: 'log', label: 'Log cập nhật TVT' },
    { id: 'lien-thong', label: 'Liên thông 4.0 - 4.0' },
];

type ColumnDef = {
    key: keyof DrugCatalogItem;
    label: string;
    numeric?: boolean;
    width?: string;
};

const COLUMNS: ColumnDef[] = [
    { key: 'id', label: 'ID', width: '68px' },
    { key: 'maTvt', label: 'Mã TVT', width: '125px' },
    { key: 'tenTvt', label: 'Tên TVT', width: '190px' },
    { key: 'hoatChat', label: 'Hoạt chất', width: '185px' },
    { key: 'hamLuong', label: 'Hàm lượng', width: '115px' },
    { key: 'donVi', label: 'Đơn vị', width: '76px' },
    { key: 'duongDung', label: 'Đường dùng', width: '105px' },
    { key: 'giaDv', label: 'Giá DV', numeric: true, width: '92px' },
    { key: 'giaBh', label: 'Giá BH', numeric: true, width: '92px' },
    { key: 'giaNhap', label: 'Giá nhập', numeric: true, width: '92px' },
    { key: 'giaBan', label: 'Giá bán', numeric: true, width: '92px' },
    { key: 'giaNhanDan', label: 'Giá nhân dân', numeric: true, width: '108px' },
    { key: 'nhomThau', label: 'Nhóm thầu', width: '88px' },
    {
        key: 'giaNuocNgoai',
        label: 'Giá nước ngoài',
        numeric: true,
        width: '112px',
    },
    { key: 'trangThai', label: 'Trạng thái', width: '126px' },
    { key: 'goiThau', label: 'Gói thầu', width: '78px' },
    { key: 'qdThau', label: 'QĐ thầu', width: '112px' },
    { key: 'ngayQd', label: 'Ngày QĐ', width: '100px' },
    { key: 'hangSanXuat', label: 'Hãng sản xuất', width: '210px' },
    { key: 'sdk', label: 'SĐK', width: '125px' },
];

type CatalogData = {
    items: DrugCatalogItem[];
    groups: DrugGroup[];
    logs: DrugLogEntry[];
    autoCode: boolean;
};

const catalogUrl = '/his/duoc/danh-muc';

export function DrugCatalog() {
    const [activeTab, setActiveTab] = useState<DrugTab>('danh-sach');
    const [{ items, groups, logs, autoCode }, setCatalog] =
        useState<CatalogData>({
            items: [],
            groups: [],
            logs: [],
            autoCode: false,
        });
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        hisRequest<CatalogData>(catalogUrl, { signal: controller.signal })
            .then(setCatalog)
            .catch((error: Error) => {
                if (!controller.signal.aborted) toast.error(error.message);
            });
        return () => controller.abort();
    }, []);

    // Top filters
    const [groupFilter, setGroupFilter] = useState('');
    const [keyword, setKeyword] = useState('');
    const [statusFilter, setStatusFilter] = useState('Đang hoạt động');
    const [colFilters, setColFilters] = useState<
        Partial<Record<keyof DrugCatalogItem, string>>
    >({});

    // Selection & pagination
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [pageSize, setPageSize] = useState(50);
    const [page, setPage] = useState(1);

    // Detail tab state & dialogs
    const [detailMode, setDetailMode] = useState<'create' | 'edit' | 'copy'>(
        'create',
    );
    const [detailItem, setDetailItem] = useState<DrugCatalogItem | undefined>(
        undefined,
    );
    const [barcodeOpen, setBarcodeOpen] = useState(false);
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

    const filteredItems = useMemo(() => {
        const kw = keyword.trim().toLowerCase();
        return items.filter((item) => {
            if (groupFilter && item.nhom !== groupFilter) return false;
            if (statusFilter && item.trangThai !== statusFilter) return false;
            if (
                kw &&
                !item.maTvt.toLowerCase().includes(kw) &&
                !item.tenTvt.toLowerCase().includes(kw) &&
                !item.hoatChat.toLowerCase().includes(kw)
            ) {
                return false;
            }
            for (const [key, raw] of Object.entries(colFilters)) {
                const q = raw?.trim().toLowerCase();
                if (!q) continue;
                const val = String(
                    item[key as keyof DrugCatalogItem] ?? '',
                ).toLowerCase();
                if (!val.includes(q)) return false;
            }
            return true;
        });
    }, [items, groupFilter, keyword, statusFilter, colFilters]);

    const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
    const currentPage = Math.min(page, totalPages);
    const startIndex = (currentPage - 1) * pageSize;
    const pageRows = filteredItems.slice(startIndex, startIndex + pageSize);

    const allPageSelected =
        pageRows.length > 0 &&
        pageRows.every((row) => selectedIds.includes(row.id));
    const selectedItems = items.filter((item) => selectedIds.includes(item.id));
    const singleSelected =
        selectedItems.length === 1 ? selectedItems[0] : undefined;

    function toggleAllOnPage() {
        if (allPageSelected) {
            const pageIdSet = new Set(pageRows.map((r) => r.id));
            setSelectedIds((current) =>
                current.filter((id) => !pageIdSet.has(id)),
            );
        } else {
            const merged = new Set([
                ...selectedIds,
                ...pageRows.map((r) => r.id),
            ]);
            setSelectedIds(Array.from(merged));
        }
    }

    function toggleRow(id: number) {
        setSelectedIds((current) =>
            current.includes(id)
                ? current.filter((x) => x !== id)
                : [...current, id],
        );
    }

    function openDetail(
        mode: 'create' | 'edit' | 'copy',
        item?: DrugCatalogItem,
    ) {
        setDetailMode(mode);
        setDetailItem(item);
        setActiveTab('chi-tiet');
    }

    async function handleSaveDetail(
        value: Omit<DrugCatalogItem, 'id'>,
        editId?: number,
    ) {
        if (busy) return;
        setBusy(true);
        try {
            const saved = await hisRequest<{ maTvt: string }>(
                editId ? `${catalogUrl}/${editId}` : catalogUrl,
                {
                    method: editId ? 'PATCH' : 'POST',
                    body: JSON.stringify(value),
                },
            );
            setActiveTab('danh-sach');
            toast.success(`Đã lưu thuốc ${saved.maTvt}.`);
            setCatalog(await hisRequest<CatalogData>(catalogUrl));
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setBusy(false);
        }
    }

    async function handleDeleteSelected() {
        if (!selectedIds.length || busy) return;
        setBusy(true);
        try {
            const { deleted } = await hisRequest<{ deleted: number }>(
                catalogUrl,
                {
                    method: 'DELETE',
                    body: JSON.stringify({ ids: selectedIds }),
                },
            );
            setSelectedIds([]);
            setDeleteConfirmOpen(false);
            toast.success(`Đã xóa ${deleted} thuốc/vật tư.`);
            setCatalog(await hisRequest<CatalogData>(catalogUrl));
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setBusy(false);
        }
    }

    function handleExportExcel() {
        const headers = COLUMNS.map((c) => c.label);
        const rows = filteredItems.map((item) =>
            COLUMNS.map((c) => {
                const raw = String(item[c.key] ?? '');
                return `"${raw.replaceAll('"', '""')}"`;
            }).join(','),
        );
        const csv = `\uFEFF${headers.join(',')}\n${rows.join('\n')}`;
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'danh-muc-thuoc-vat-tu.csv';
        link.click();
        URL.revokeObjectURL(url);
        toast.success(
            `Đã xuất ${filteredItems.length} dòng ra tệp Excel (CSV).`,
        );
    }

    const hasColumnFilters = Object.values(colFilters).some(
        (v) => v && v.trim(),
    );

    return (
        <div className="dc-root">
            {/* Top Tabs */}
            <div
                className="dc-tabs"
                role="tablist"
                aria-label="Chức năng danh mục thuốc vật tư"
            >
                {TABS.map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === tab.id}
                        className={
                            activeTab === tab.id ? 'dc-tab is-active' : 'dc-tab'
                        }
                        onClick={() => {
                            if (
                                tab.id === 'chi-tiet' &&
                                !detailItem &&
                                singleSelected
                            ) {
                                setDetailMode('edit');
                                setDetailItem(singleSelected);
                            }
                            setActiveTab(tab.id);
                        }}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {activeTab === 'danh-sach' && (
                <>
                    {/* Filter Row */}
                    <div className="dc-filter-bar">
                        <label className="dc-filter-item">
                            <span className="dc-filter-label">Nhóm :</span>
                            <select
                                className="dc-select"
                                value={groupFilter}
                                onChange={(e) => {
                                    setGroupFilter(e.target.value);
                                    setPage(1);
                                }}
                            >
                                <option value="">Chọn nhóm</option>
                                {groups.map((g) => (
                                    <option key={g.value} value={g.name}>
                                        {g.name}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="dc-filter-item dc-filter-item--wide">
                            <span className="dc-filter-label">
                                Thuốc vật tư :
                            </span>
                            <input
                                type="search"
                                className="dc-input"
                                placeholder="Nhập tên hoặc mã thuốc vật tư"
                                value={keyword}
                                onChange={(e) => {
                                    setKeyword(e.target.value);
                                    setPage(1);
                                }}
                            />
                        </label>

                        <label className="dc-filter-item">
                            <span className="dc-filter-label">
                                Trạng thái :
                            </span>
                            <select
                                className="dc-select"
                                value={statusFilter}
                                onChange={(e) => {
                                    setStatusFilter(e.target.value);
                                    setPage(1);
                                }}
                            >
                                <option value="Đang hoạt động">
                                    Đang hoạt động
                                </option>
                                <option value="Ngừng hoạt động">
                                    Ngừng hoạt động
                                </option>
                                <option value="">Tất cả trạng thái</option>
                            </select>
                        </label>
                    </div>

                    {/* Section Header & Toolbar */}
                    <div className="dc-card">
                        <div className="dc-toolbar">
                            <div className="dc-toolbar__left">
                                <h2 className="dc-toolbar__title">
                                    DANH SÁCH THUỐC VẬT TƯ
                                </h2>
                                {selectedIds.length > 0 && (
                                    <span className="dc-selected-badge">
                                        Đã chọn {selectedIds.length}
                                    </span>
                                )}
                                {hasColumnFilters && (
                                    <button
                                        type="button"
                                        className="dc-clear-btn"
                                        onClick={() => {
                                            setColFilters({});
                                            setPage(1);
                                        }}
                                    >
                                        Xóa lọc cột
                                    </button>
                                )}
                            </div>
                            <div className="dc-toolbar__actions">
                                <button
                                    type="button"
                                    className="dc-btn dc-btn--outline-primary"
                                    onClick={() => openDetail('create')}
                                >
                                    Thêm
                                </button>
                                <button
                                    type="button"
                                    className="dc-btn"
                                    disabled={!singleSelected}
                                    onClick={() =>
                                        singleSelected &&
                                        openDetail('edit', singleSelected)
                                    }
                                >
                                    Sửa
                                </button>
                                <button
                                    type="button"
                                    className="dc-btn"
                                    disabled={!singleSelected}
                                    onClick={() =>
                                        singleSelected &&
                                        openDetail('copy', singleSelected)
                                    }
                                >
                                    Sao chép
                                </button>
                                <button
                                    type="button"
                                    className="dc-btn dc-btn--outline-primary"
                                    disabled={!filteredItems.length}
                                    onClick={() => setBarcodeOpen(true)}
                                >
                                    <Printer size={14} aria-hidden="true" />
                                    <span>In Barcode</span>
                                </button>
                                <button
                                    type="button"
                                    className="dc-btn dc-btn--outline-primary"
                                    disabled={!filteredItems.length}
                                    onClick={handleExportExcel}
                                >
                                    <Download size={14} aria-hidden="true" />
                                    <span>Xuất Excel</span>
                                </button>
                                <button
                                    type="button"
                                    className="dc-btn dc-btn--danger"
                                    disabled={!selectedIds.length}
                                    onClick={() => setDeleteConfirmOpen(true)}
                                >
                                    Xóa
                                </button>
                                <button
                                    type="button"
                                    className="dc-btn dc-btn--icon"
                                    aria-label="Tùy chọn khác"
                                    title="Tùy chọn khác"
                                >
                                    <MoreVertical
                                        size={15}
                                        aria-hidden="true"
                                    />
                                </button>
                            </div>
                        </div>

                        {/* Data Table */}
                        <div
                            className="dc-table-scroll"
                            role="region"
                            aria-label="Bảng danh sách thuốc vật tư"
                            tabIndex={0}
                        >
                            <table className="dc-table">
                                <thead>
                                    <tr>
                                        <th
                                            scope="col"
                                            className="dc-col-check"
                                        >
                                            <input
                                                type="checkbox"
                                                aria-label="Chọn tất cả dòng trên trang"
                                                checked={allPageSelected}
                                                onChange={toggleAllOnPage}
                                            />
                                        </th>
                                        {COLUMNS.map((col) => (
                                            <th
                                                key={col.key}
                                                scope="col"
                                                className={
                                                    col.numeric
                                                        ? 'is-num'
                                                        : undefined
                                                }
                                                style={{ minWidth: col.width }}
                                            >
                                                {col.label}
                                            </th>
                                        ))}
                                    </tr>
                                    <tr className="dc-filter-row">
                                        <th className="dc-col-check" />
                                        {COLUMNS.map((col) => (
                                            <th key={col.key}>
                                                <input
                                                    type="text"
                                                    className="dc-col-filter"
                                                    placeholder="Tìm"
                                                    aria-label={`Lọc theo ${col.label}`}
                                                    value={
                                                        colFilters[col.key] ??
                                                        ''
                                                    }
                                                    onChange={(e) => {
                                                        setColFilters(
                                                            (current) => ({
                                                                ...current,
                                                                [col.key]:
                                                                    e.target
                                                                        .value,
                                                            }),
                                                        );
                                                        setPage(1);
                                                    }}
                                                />
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {pageRows.map((row) => {
                                        const isSelected = selectedIds.includes(
                                            row.id,
                                        );
                                        return (
                                            <tr
                                                key={row.id}
                                                className={
                                                    isSelected
                                                        ? 'is-selected'
                                                        : undefined
                                                }
                                                onDoubleClick={() =>
                                                    openDetail('edit', row)
                                                }
                                            >
                                                <td className="dc-col-check">
                                                    <input
                                                        type="checkbox"
                                                        aria-label={`Chọn ${row.tenTvt}`}
                                                        checked={isSelected}
                                                        onChange={() =>
                                                            toggleRow(row.id)
                                                        }
                                                    />
                                                </td>
                                                {COLUMNS.map((col) => {
                                                    const raw = row[col.key];
                                                    const text =
                                                        col.numeric &&
                                                        typeof raw === 'number'
                                                            ? moneyFormat.format(
                                                                  raw,
                                                              )
                                                            : String(raw ?? '');
                                                    return (
                                                        <td
                                                            key={col.key}
                                                            className={
                                                                col.numeric
                                                                    ? 'is-num'
                                                                    : undefined
                                                            }
                                                            title={text}
                                                        >
                                                            {col.key ===
                                                            'trangThai' ? (
                                                                <span
                                                                    className={
                                                                        row.trangThai ===
                                                                        'Đang hoạt động'
                                                                            ? 'dc-status is-active'
                                                                            : 'dc-status is-inactive'
                                                                    }
                                                                >
                                                                    {text}
                                                                </span>
                                                            ) : (
                                                                text
                                                            )}
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        );
                                    })}
                                    {pageRows.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={COLUMNS.length + 1}
                                                className="dc-empty"
                                            >
                                                Không tìm thấy thuốc hoặc vật tư
                                                phù hợp với điều kiện lọc.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination Footer */}
                        <div className="dc-pagination">
                            <div className="dc-pagination__controls">
                                <select
                                    className="dc-select dc-page-size"
                                    aria-label="Số dòng mỗi trang"
                                    value={pageSize}
                                    onChange={(e) => {
                                        setPageSize(Number(e.target.value));
                                        setPage(1);
                                    }}
                                >
                                    <option value={10}>10 / trang</option>
                                    <option value={20}>20 / trang</option>
                                    <option value={50}>50 / trang</option>
                                    <option value={100}>100 / trang</option>
                                </select>

                                <div
                                    className="dc-page-buttons"
                                    aria-label="Điều hướng trang"
                                >
                                    <button
                                        type="button"
                                        className="dc-page-btn"
                                        aria-label="Trang trước"
                                        disabled={currentPage <= 1}
                                        onClick={() => setPage(currentPage - 1)}
                                    >
                                        <ChevronLeft
                                            size={15}
                                            aria-hidden="true"
                                        />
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
                                                    ? 'dc-page-btn is-current'
                                                    : 'dc-page-btn'
                                            }
                                            aria-current={
                                                p === currentPage
                                                    ? 'page'
                                                    : undefined
                                            }
                                            onClick={() => setPage(p)}
                                        >
                                            {p}
                                        </button>
                                    ))}
                                    <button
                                        type="button"
                                        className="dc-page-btn"
                                        aria-label="Trang sau"
                                        disabled={currentPage >= totalPages}
                                        onClick={() => setPage(currentPage + 1)}
                                    >
                                        <ChevronRight
                                            size={15}
                                            aria-hidden="true"
                                        />
                                    </button>
                                </div>

                                <span className="dc-page-summary">
                                    {filteredItems.length === 0
                                        ? '0 / 0'
                                        : `${startIndex + 1} đến ${Math.min(startIndex + pageSize, filteredItems.length)} / ${filteredItems.length}`}
                                </span>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {activeTab === 'chi-tiet' && (
                <DrugDetailTab
                    autoCode={autoCode}
                    groups={groups}
                    busy={busy}
                    key={`${detailMode}-${detailItem?.id ?? 'new'}`}
                    mode={detailMode}
                    item={detailItem}
                    onSave={handleSaveDetail}
                    onCancel={() => setActiveTab('danh-sach')}
                />
            )}

            {activeTab === 'tuong-tac' && (
                <div className="dc-card">
                    <div className="dc-toolbar">
                        <h2 className="dc-toolbar__title">
                            TƯƠNG TÁC THUỐC VẬT TƯ
                        </h2>
                    </div>
                    <div className="dc-subtab-body">
                        <p className="dc-muted">
                            {singleSelected
                                ? `Chưa có nguồn dữ liệu để kiểm tra tương tác cho ${singleSelected.maTvt} — ${singleSelected.tenTvt}.`
                                : 'Chọn 1 thuốc trong tab Danh sách TVT để tra cứu và thiết lập cảnh báo tương tác thuốc.'}
                        </p>
                    </div>
                </div>
            )}

            {activeTab === 'log' && (
                <div className="dc-card">
                    <div className="dc-toolbar">
                        <h2 className="dc-toolbar__title">
                            LOG CẬP NHẬT THUỐC VẬT TƯ
                        </h2>
                    </div>
                    <div className="dc-table-scroll">
                        <table className="dc-table">
                            <thead>
                                <tr>
                                    <th scope="col">Thời gian</th>
                                    <th scope="col">Người thực hiện</th>
                                    <th scope="col">Hành động</th>
                                    <th scope="col">Mã TVT</th>
                                    <th scope="col">Chi tiết</th>
                                </tr>
                            </thead>
                            <tbody>
                                {logs.map((entry) => (
                                    <tr key={entry.id}>
                                        <td>{entry.thoiGian}</td>
                                        <td>{entry.nguoiThucHien}</td>
                                        <td>{entry.hanhDong}</td>
                                        <td>{entry.maTvt}</td>
                                        <td>{entry.chiTiet}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {activeTab === 'lien-thong' && (
                <div className="dc-card">
                    <div className="dc-toolbar">
                        <h2 className="dc-toolbar__title">
                            LIÊN THÔNG DƯỢC QUỐC GIA 4.0 - 4.0
                        </h2>
                    </div>
                    <div className="dc-subtab-body">
                        <p>
                            Tra cứu đối chiếu số đăng ký lưu hành và hoạt chất
                            chuẩn tại cổng dịch vụ công:{' '}
                            <a
                                className="his-source"
                                href="https://dichvucong.dav.gov.vn/congbothuoc/index"
                                target="_blank"
                                rel="noreferrer"
                            >
                                Cục Quản lý Dược (DAV)
                            </a>
                        </p>
                        <p className="dc-muted">
                            Chưa kết nối API đồng bộ danh mục dược.
                        </p>
                    </div>
                </div>
            )}

            {/* Print Barcode Dialog */}
            <Dialog open={barcodeOpen} onOpenChange={setBarcodeOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Xem trước In Barcode</DialogTitle>
                        <DialogDescription>
                            {selectedItems.length > 0
                                ? `Đang chuẩn bị tem mã vạch cho ${selectedItems.length} thuốc/vật tư đã chọn.`
                                : 'Chưa chọn dòng cụ thể, hiển thị mẫu cho 3 thuốc đầu tiên.'}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="dc-barcode-list">
                        {(selectedItems.length > 0
                            ? selectedItems
                            : pageRows.slice(0, 3)
                        ).map((item) => (
                            <div key={item.id} className="dc-barcode-card">
                                <strong>{item.tenTvt}</strong>
                                <div className="dc-barcode-bars">
                                    {item.barcode || 'Chưa có mã vạch'}
                                </div>
                                <span>
                                    {item.maTvt} · {item.donVi} ·{' '}
                                    {formatPrice(item.giaBan)}
                                </span>
                            </div>
                        ))}
                    </div>
                    <DialogFooter>
                        <button
                            type="button"
                            className="dc-btn"
                            onClick={() => setBarcodeOpen(false)}
                        >
                            Đóng
                        </button>
                        <button
                            type="button"
                            className="dc-btn dc-btn--primary"
                            onClick={() => {
                                setBarcodeOpen(false);
                                toast.info('Chưa cấu hình in mã vạch.');
                            }}
                        >
                            In ngay
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Delete Confirmation Dialog */}
            <Dialog
                open={deleteConfirmOpen}
                onOpenChange={setDeleteConfirmOpen}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Xác nhận xóa thuốc / vật tư</DialogTitle>
                        <DialogDescription>
                            Bạn có chắc muốn xóa {selectedIds.length} mục đã
                            chọn khỏi danh sách hiện tại không?
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <button
                            type="button"
                            className="dc-btn"
                            onClick={() => setDeleteConfirmOpen(false)}
                        >
                            Hủy
                        </button>
                        <button
                            type="button"
                            className="dc-btn dc-btn--danger-solid"
                            onClick={handleDeleteSelected}
                        >
                            Xác nhận xóa
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
