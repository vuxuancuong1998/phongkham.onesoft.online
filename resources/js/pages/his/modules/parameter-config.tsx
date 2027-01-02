import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    Download,
    Edit,
    List,
    PlusSquare,
    RefreshCw,
    Save,
    X,
    XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { hisRequest } from '@/lib/his-request';
import { Spinner } from '@/components/ui/spinner';
import '../../../../css/his-parameter-config.css';

type ParamItem = {
    id: number;
    nhom: string;
    maCauHinh: string;
    giaTri: string;
    tenCauHinh: string;
    moTa: string;
    khoaChinhSua: boolean;
};

const parameterUrl = '/his/cau-hinh-tham-so/tham-so';
type ParameterData = { items: ParamItem[]; groups: string[] };

type Mode = 'view' | 'create' | 'edit';

export function ParameterConfig() {
    const [items, setItems] = useState<ParamItem[]>([]);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [groups, setGroups] = useState<string[]>([]);
    const [mode, setMode] = useState<Mode>('view');

    // Left table column filters
    const [codeFilter, setCodeFilter] = useState('');
    const [valueFilter, setValueFilter] = useState('');
    const [nameFilter, setNameFilter] = useState('');
    const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);
    const [pageSize, setPageSize] = useState(100);
    const [page, setPage] = useState(1);

    // Right panel form state
    const [searchCode, setSearchCode] = useState('');
    const [formNhom, setFormNhom] = useState('');
    const [formMa, setFormMa] = useState('');
    const [formGiaTri, setFormGiaTri] = useState('');
    const [formTen, setFormTen] = useState('');
    const [formMoTa, setFormMoTa] = useState('');
    const [formKhoa, setFormKhoa] = useState(false);

    // Busy states
    const [saving, setSaving] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const controller = new AbortController();
        hisRequest<ParameterData>(parameterUrl, { signal: controller.signal })
            .then(({ items, groups }) => {
                if (controller.signal.aborted) return;
                setItems(items);
                setGroups(groups);
                setSelectedId(items[0]?.id ?? null);
            })
            .catch((error: Error) => {
                if (!controller.signal.aborted) toast.error(error.message);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, []);

    const selectedItem = useMemo(
        () => items.find((item) => item.id === selectedId) ?? null,
        [items, selectedId],
    );

    const filteredItems = useMemo(() => {
        const cf = codeFilter.trim().toLowerCase();
        const vf = valueFilter.trim().toLowerCase();
        const nf = nameFilter.trim().toLowerCase();
        return items.filter((item) => {
            if (cf && !item.maCauHinh.toLowerCase().includes(cf)) return false;
            if (vf && !item.giaTri.toLowerCase().includes(vf)) return false;
            if (nf && !item.tenCauHinh.toLowerCase().includes(nf)) return false;
            return true;
        });
    }, [items, codeFilter, valueFilter, nameFilter]);

    const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
    const currentPage = Math.min(page, totalPages);
    const startIndex = (currentPage - 1) * pageSize;
    const pageRows = filteredItems.slice(startIndex, startIndex + pageSize);

    const groupedRows = useMemo(() => {
        const map = new Map<string, ParamItem[]>();
        for (const row of pageRows) {
            const list = map.get(row.nhom) ?? [];
            list.push(row);
            map.set(row.nhom, list);
        }
        return Array.from(map.entries());
    }, [pageRows]);

    const matchingCodes = useMemo(() => {
        const q = searchCode.trim().toLowerCase();
        if (!q) return items;
        return items.filter((item) => item.maCauHinh.toLowerCase().includes(q));
    }, [items, searchCode]);

    const isEditing = mode !== 'view';

    function populateForm(item: ParamItem | null) {
        if (!item) {
            setFormNhom(groups[0] ?? '');
            setFormMa('');
            setFormGiaTri('');
            setFormTen('');
            setFormMoTa('');
            setFormKhoa(false);
            return;
        }
        setFormNhom(item.nhom);
        setFormMa(item.maCauHinh);
        setFormGiaTri(item.giaTri);
        setFormTen(item.tenCauHinh);
        setFormMoTa(item.moTa);
        setFormKhoa(item.khoaChinhSua);
    }

    function selectRow(item: ParamItem) {
        setSelectedId(item.id);
        setMode('view');
        populateForm(item);
    }

    function startCreate() {
        setMode('create');
        populateForm(null);
    }

    function startEdit() {
        if (!selectedItem) return;
        if (selectedItem.khoaChinhSua) {
            toast.error('Tham số này đã được khóa chỉnh sửa bởi hệ thống.');
            return;
        }
        populateForm(selectedItem);
        setMode('edit');
    }

    function cancelEdit() {
        setMode('view');
        populateForm(selectedItem);
    }

    async function handleSave(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (
            !isEditing ||
            saving ||
            loading ||
            (mode === 'edit' && selectedId === null)
        )
            return;

        const input = {
            maCauHinh: formMa,
            tenCauHinh: formTen,
            nhom: formNhom,
            giaTri: formGiaTri,
            moTa: formMoTa,
            khoaChinhSua: formKhoa,
        };
        setSaving(true);
        try {
            const created = mode === 'create';
            const item = await hisRequest<ParamItem>(
                created ? parameterUrl : `${parameterUrl}/${selectedId}`,
                {
                    method: created ? 'POST' : 'PATCH',
                    body: JSON.stringify(input),
                },
            );
            setItems((current) =>
                created
                    ? [item, ...current]
                    : current.map((row) => (row.id === item.id ? item : row)),
            );
            selectRow(item);
            toast.success(`Đã lưu tham số ${item.maCauHinh}.`);
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setSaving(false);
        }
    }

    async function reload() {
        if (loading || saving || isEditing) return;
        setLoading(true);
        try {
            const result = await hisRequest<ParameterData>(parameterUrl);
            setItems(result.items);
            setGroups(result.groups);
            setSelectedId((id) =>
                result.items.some((item) => item.id === id)
                    ? id
                    : (result.items[0]?.id ?? null),
            );
            toast.success('Đã tải lại tham số của cơ sở.');
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setLoading(false);
        }
    }

    function handleExportExcel() {
        const headers = [
            'Nhóm',
            'Mã cấu hình',
            'Giá trị TL',
            'Tên cấu hình',
            'Mô tả',
        ];
        const rows = filteredItems.map((item) =>
            [item.nhom, item.maCauHinh, item.giaTri, item.tenCauHinh, item.moTa]
                .map((v) => (/^[\s]*[=+@-]|^[\t\r\n]/.test(v) ? "'" + v : v))
                .map((v) => `"${v.replaceAll('"', '""')}"`)
                .join(','),
        );
        const csv = `\uFEFF${headers.join(',')}\n${rows.join('\n')}`;
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'cau-hinh-tham-so.csv';
        link.click();
        URL.revokeObjectURL(url);
        toast.success(
            `Đã xuất ${filteredItems.length} tham số cấu hình ra tệp Excel (CSV).`,
        );
    }

    function toggleGroup(groupName: string) {
        setCollapsedGroups((current) =>
            current.includes(groupName)
                ? current.filter((g) => g !== groupName)
                : [...current, groupName],
        );
    }

    // Values displayed in right form when in view mode vs edit/create mode
    const displayTen = isEditing ? formTen : (selectedItem?.tenCauHinh ?? '');
    const displayNhom = isEditing
        ? formNhom
        : (selectedItem?.nhom ?? groups[0] ?? '');
    const displayMa = isEditing ? formMa : (selectedItem?.maCauHinh ?? '');
    const displayGiaTri = isEditing ? formGiaTri : (selectedItem?.giaTri ?? '');
    const displayMoTa = isEditing ? formMoTa : (selectedItem?.moTa ?? '');
    const displayKhoa = isEditing
        ? formKhoa
        : (selectedItem?.khoaChinhSua ?? false);

    return (
        <div className="pc-root">
            <div className="pc-split">
                {/* LEFT PANEL: Danh sách cấu hình */}
                <section className="pc-card" aria-labelledby="pc-list-title">
                    <header className="pc-card-header">
                        <div className="pc-header-left">
                            <List size={16} aria-hidden="true" />
                            <h2 id="pc-list-title">Danh sách cấu hình</h2>
                        </div>
                        <span className="pc-header-count">
                            {filteredItems.length} tham số
                        </span>
                    </header>

                    <div
                        className="pc-table-scroll"
                        role="region"
                        aria-label="Bảng danh sách tham số cấu hình"
                        tabIndex={0}
                    >
                        <table className="pc-table">
                            <thead>
                                <tr>
                                    <th
                                        scope="col"
                                        style={{ minWidth: '220px' }}
                                    >
                                        Mã cấu hình
                                    </th>
                                    <th
                                        scope="col"
                                        style={{ minWidth: '100px' }}
                                    >
                                        Giá trị TL
                                    </th>
                                    <th
                                        scope="col"
                                        style={{ minWidth: '280px' }}
                                    >
                                        Tên cấu hình
                                    </th>
                                </tr>
                                <tr className="pc-filter-row">
                                    <th>
                                        <div className="pc-filter-input-wrap">
                                            <input
                                                type="text"
                                                className="pc-col-filter"
                                                placeholder="Lọc mã…"
                                                aria-label="Lọc theo Mã cấu hình"
                                                value={codeFilter}
                                                onChange={(e) => {
                                                    setCodeFilter(
                                                        e.target.value,
                                                    );
                                                    setPage(1);
                                                }}
                                            />
                                            {codeFilter && (
                                                <button
                                                    type="button"
                                                    className="pc-filter-clear"
                                                    aria-label="Xóa lọc mã"
                                                    onClick={() =>
                                                        setCodeFilter('')
                                                    }
                                                >
                                                    <X
                                                        size={13}
                                                        aria-hidden="true"
                                                    />
                                                </button>
                                            )}
                                        </div>
                                    </th>
                                    <th>
                                        <div className="pc-filter-input-wrap">
                                            <input
                                                type="text"
                                                className="pc-col-filter"
                                                placeholder="Lọc…"
                                                aria-label="Lọc theo Giá trị TL"
                                                value={valueFilter}
                                                onChange={(e) => {
                                                    setValueFilter(
                                                        e.target.value,
                                                    );
                                                    setPage(1);
                                                }}
                                            />
                                            {valueFilter && (
                                                <button
                                                    type="button"
                                                    className="pc-filter-clear"
                                                    aria-label="Xóa lọc giá trị"
                                                    onClick={() =>
                                                        setValueFilter('')
                                                    }
                                                >
                                                    <X
                                                        size={13}
                                                        aria-hidden="true"
                                                    />
                                                </button>
                                            )}
                                        </div>
                                    </th>
                                    <th>
                                        <div className="pc-filter-input-wrap">
                                            <input
                                                type="text"
                                                className="pc-col-filter"
                                                placeholder="Lọc tên cấu hình…"
                                                aria-label="Lọc theo Tên cấu hình"
                                                value={nameFilter}
                                                onChange={(e) => {
                                                    setNameFilter(
                                                        e.target.value,
                                                    );
                                                    setPage(1);
                                                }}
                                            />
                                            {nameFilter && (
                                                <button
                                                    type="button"
                                                    className="pc-filter-clear"
                                                    aria-label="Xóa lọc tên"
                                                    onClick={() =>
                                                        setNameFilter('')
                                                    }
                                                >
                                                    <X
                                                        size={13}
                                                        aria-hidden="true"
                                                    />
                                                </button>
                                            )}
                                        </div>
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {groupedRows.map(([groupName, rows]) => {
                                    const collapsed =
                                        collapsedGroups.includes(groupName);
                                    return (
                                        <ParamGroup
                                            key={groupName}
                                            groupName={groupName}
                                            rows={rows}
                                            collapsed={collapsed}
                                            selectedId={selectedId}
                                            onToggle={() =>
                                                toggleGroup(groupName)
                                            }
                                            onSelect={(item) => {
                                                if (!saving && !isEditing)
                                                    selectRow(item);
                                            }}
                                            onDoubleClick={(item) => {
                                                if (saving || isEditing) return;
                                                selectRow(item);
                                                if (!item.khoaChinhSua) {
                                                    setMode('edit');
                                                }
                                            }}
                                        />
                                    );
                                })}
                                {pageRows.length === 0 && (
                                    <tr>
                                        <td colSpan={3} className="pc-empty">
                                            {loading
                                                ? 'Đang tải tham số…'
                                                : 'Không tìm thấy tham số cấu hình phù hợp.'}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Footer Bar: Xuất excel + Pagination */}
                    <div className="pc-footer">
                        <div className="pc-footer-left">
                            <button
                                type="button"
                                className="pc-footer-link"
                                onClick={() => {
                                    setCodeFilter('');
                                    setValueFilter('');
                                    setNameFilter('');
                                    setPage(1);
                                    void reload();
                                }}
                                title="Làm mới danh sách"
                            >
                                <RefreshCw size={14} aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                className="pc-footer-link"
                                onClick={handleExportExcel}
                                disabled={!filteredItems.length}
                            >
                                <Download size={14} aria-hidden="true" />
                                <span>Xuất excel</span>
                            </button>
                        </div>

                        <div
                            className="pc-footer-pager"
                            aria-label="Phân trang cấu hình"
                        >
                            <button
                                type="button"
                                className="pc-page-btn"
                                disabled={currentPage <= 1}
                                aria-label="Trang đầu"
                                onClick={() => setPage(1)}
                            >
                                <ChevronsLeft size={14} aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                className="pc-page-btn"
                                disabled={currentPage <= 1}
                                aria-label="Trang trước"
                                onClick={() => setPage(currentPage - 1)}
                            >
                                <ChevronLeft size={14} aria-hidden="true" />
                            </button>
                            <span className="pc-page-indicator">
                                Tr. <strong>{currentPage}</strong> /{' '}
                                {totalPages}
                            </span>
                            <button
                                type="button"
                                className="pc-page-btn"
                                disabled={currentPage >= totalPages}
                                aria-label="Trang sau"
                                onClick={() => setPage(currentPage + 1)}
                            >
                                <ChevronRight size={14} aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                className="pc-page-btn"
                                disabled={currentPage >= totalPages}
                                aria-label="Trang cuối"
                                onClick={() => setPage(totalPages)}
                            >
                                <ChevronsRight size={14} aria-hidden="true" />
                            </button>
                            <select
                                className="pc-select pc-page-size"
                                aria-label="Số dòng mỗi trang"
                                value={pageSize}
                                onChange={(e) => {
                                    setPageSize(Number(e.target.value));
                                    setPage(1);
                                }}
                            >
                                <option value={20}>20</option>
                                <option value={50}>50</option>
                                <option value={100}>100</option>
                            </select>
                        </div>

                        <span className="pc-footer-range">
                            {filteredItems.length === 0
                                ? '0 / 0'
                                : `${startIndex + 1} đến ${Math.min(startIndex + pageSize, filteredItems.length)} / ${filteredItems.length}`}
                        </span>
                    </div>
                </section>

                {/* RIGHT PANEL: Thông tin cấu hình thiết lập */}
                <section className="pc-card" aria-labelledby="pc-detail-title">
                    <header className="pc-card-header">
                        <h2 id="pc-detail-title">
                            Thông tin cấu hình thiết lập
                        </h2>
                        <span className="pc-mode-pill">
                            {mode === 'view'
                                ? 'Xem'
                                : mode === 'create'
                                  ? 'Thêm mới'
                                  : 'Chỉnh sửa'}
                        </span>
                    </header>

                    <form className="pc-form" onSubmit={handleSave}>
                        <div className="pc-form-row">
                            <label className="pc-label" htmlFor="pc-ten">
                                Tên cấu hình
                            </label>
                            <input
                                id="pc-ten"
                                className="pc-input"
                                type="text"
                                readOnly={!isEditing}
                                required
                                placeholder="Nhập tên cấu hình"
                                value={displayTen}
                                onChange={(e) => setFormTen(e.target.value)}
                            />
                        </div>

                        <div className="pc-form-row">
                            <label className="pc-label" htmlFor="pc-nhom">
                                Nhóm cấu hình
                            </label>
                            <select
                                id="pc-nhom"
                                className="pc-select"
                                disabled={!isEditing}
                                value={displayNhom}
                                onChange={(e) => setFormNhom(e.target.value)}
                            >
                                {groups.map((g) => (
                                    <option key={g} value={g}>
                                        {g}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="pc-form-row">
                            <label
                                className="pc-label"
                                htmlFor="pc-search-code"
                            >
                                Search Mã CH
                            </label>
                            <input
                                id="pc-search-code"
                                className="pc-input"
                                type="search"
                                placeholder="Gõ để tìm nhanh mã cấu hình…"
                                value={searchCode}
                                onChange={(e) => setSearchCode(e.target.value)}
                            />
                        </div>

                        <div className="pc-form-row">
                            <label className="pc-label" htmlFor="pc-ma">
                                Mã cấu hình
                            </label>
                            <div className="pc-code-value-group">
                                {mode === 'view' ? (
                                    <select
                                        id="pc-ma"
                                        className="pc-select"
                                        value={selectedId ?? ''}
                                        onChange={(e) => {
                                            const found = items.find(
                                                (item) =>
                                                    item.id ===
                                                    Number(e.target.value),
                                            );
                                            if (found) selectRow(found);
                                        }}
                                    >
                                        {matchingCodes.map((item) => (
                                            <option
                                                key={item.id}
                                                value={item.id}
                                            >
                                                {item.maCauHinh}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        id="pc-ma"
                                        className="pc-input"
                                        type="text"
                                        required
                                        placeholder="VD: HIS_TEN_THAM_SO"
                                        value={displayMa}
                                        onChange={(e) =>
                                            setFormMa(e.target.value)
                                        }
                                    />
                                )}
                                <div className="pc-inline-value">
                                    <label
                                        className="pc-inline-label"
                                        htmlFor="pc-giatri"
                                    >
                                        Giá trị
                                    </label>
                                    <input
                                        id="pc-giatri"
                                        className="pc-input"
                                        type="text"
                                        readOnly={!isEditing}
                                        placeholder="Giá trị"
                                        value={displayGiaTri}
                                        onChange={(e) =>
                                            setFormGiaTri(e.target.value)
                                        }
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="pc-form-row pc-form-row--top">
                            <label className="pc-label" htmlFor="pc-mota">
                                Mô tả
                            </label>
                            <textarea
                                id="pc-mota"
                                className="pc-textarea"
                                rows={6}
                                readOnly={!isEditing}
                                placeholder="Mô tả ý nghĩa và các giá trị hợp lệ của tham số…"
                                value={displayMoTa}
                                onChange={(e) => setFormMoTa(e.target.value)}
                            />
                        </div>

                        <div className="pc-form-row">
                            <span />
                            <label className="pc-checkbox">
                                <input
                                    type="checkbox"
                                    disabled={!isEditing}
                                    checked={displayKhoa}
                                    onChange={(e) =>
                                        setFormKhoa(e.target.checked)
                                    }
                                />
                                <span>Khóa chỉnh sửa sau khi lưu.</span>
                            </label>
                        </div>

                        <div className="pc-actions">
                            <button
                                type="button"
                                className="pc-btn pc-btn--primary"
                                disabled={
                                    isEditing || loading || !groups.length
                                }
                                onClick={startCreate}
                            >
                                <PlusSquare size={15} aria-hidden="true" />
                                <span>Thêm</span>
                            </button>
                            <button
                                type="button"
                                className="pc-btn pc-btn--primary"
                                disabled={
                                    !selectedItem ||
                                    isEditing ||
                                    loading ||
                                    selectedItem.khoaChinhSua
                                }
                                onClick={startEdit}
                            >
                                <Edit size={15} aria-hidden="true" />
                                <span>Sửa</span>
                            </button>
                            <button
                                type="submit"
                                className="pc-btn pc-btn--primary"
                                disabled={!isEditing || saving}
                                aria-busy={saving}
                            >
                                {saving ? (
                                    <Spinner aria-hidden="true" />
                                ) : (
                                    <Save size={15} aria-hidden="true" />
                                )}
                                <span>{saving ? 'Đang lưu…' : 'Lưu'}</span>
                            </button>
                            <button
                                type="button"
                                className="pc-btn"
                                disabled={!isEditing || saving}
                                onClick={cancelEdit}
                            >
                                <XCircle size={15} aria-hidden="true" />
                                <span>Hủy</span>
                            </button>
                            <button
                                type="button"
                                className="pc-btn pc-btn--outline-primary"
                                disabled={loading || isEditing || saving}
                                aria-busy={loading}
                                onClick={() => void reload()}
                            >
                                {loading ? (
                                    <Spinner aria-hidden="true" />
                                ) : (
                                    <RefreshCw size={15} aria-hidden="true" />
                                )}
                                <span>
                                    {loading ? 'Đang nạp…' : 'Tải lại tham số'}
                                </span>
                            </button>
                        </div>
                    </form>
                </section>
            </div>
        </div>
    );
}

function ParamGroup({
    groupName,
    rows,
    collapsed,
    selectedId,
    onToggle,
    onSelect,
    onDoubleClick,
}: {
    groupName: string;
    rows: ParamItem[];
    collapsed: boolean;
    selectedId: number | null;
    onToggle: () => void;
    onSelect: (item: ParamItem) => void;
    onDoubleClick: (item: ParamItem) => void;
}) {
    return (
        <>
            <tr className="pc-group-row">
                <td colSpan={3}>
                    <button
                        type="button"
                        className="pc-group-toggle"
                        onClick={onToggle}
                        aria-expanded={!collapsed}
                    >
                        {collapsed ? (
                            <ChevronRight size={14} aria-hidden="true" />
                        ) : (
                            <ChevronDown size={14} aria-hidden="true" />
                        )}
                        <span>{groupName}</span>
                        <span className="pc-group-count">({rows.length})</span>
                    </button>
                </td>
            </tr>
            {!collapsed &&
                rows.map((row) => (
                    <tr
                        key={row.id}
                        className={
                            selectedId === row.id ? 'is-selected' : undefined
                        }
                        onClick={() => onSelect(row)}
                        onDoubleClick={() => onDoubleClick(row)}
                    >
                        <td className="pc-col-code" title={row.maCauHinh}>
                            {row.maCauHinh}
                        </td>
                        <td className="pc-col-val" title={row.giaTri}>
                            {row.giaTri}
                        </td>
                        <td className="pc-col-name" title={row.tenCauHinh}>
                            {row.tenCauHinh}
                        </td>
                    </tr>
                ))}
        </>
    );
}
