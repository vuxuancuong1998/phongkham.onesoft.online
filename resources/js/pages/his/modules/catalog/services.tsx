import { Form, Link, usePage } from '@inertiajs/react';
import { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Download, Upload } from 'lucide-react';
import { toast } from 'sonner';
import InputError from '@/components/input-error';
import { Spinner } from '@/components/ui/spinner';
import { hisClinicHeaders } from '@/lib/his-request';
import { CatalogPager } from './catalog-pager';
import { catalogUrl } from './types';
import type { CatalogPage, GroupRow, ServiceRow } from './types';
import '../../../../../css/his-service-catalog.css';

const money = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

type FormMode = 'view' | 'create' | 'edit' | 'copy';

export function ServiceCatalog({
    page,
    groups,
}: {
    page: CatalogPage<ServiceRow>;
    groups: GroupRow[];
}) {
    const { adminClinic } = usePage<{ adminClinic?: { id: number } | null }>()
        .props;
    // Top filters
    const [groupFilter, setGroupFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('1');

    // Left table column filters & selection
    const [codeFilter, setCodeFilter] = useState('');
    const [bytFilter, setBytFilter] = useState('');
    const [nameFilter, setNameFilter] = useState('');
    const [unitFilter, setUnitFilter] = useState('');
    const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);
    const [checkedIds, setCheckedIds] = useState<number[]>([]);
    const [selectedId, setSelectedId] = useState<number | null>(
        () => page.data[0]?.id ?? null,
    );

    // Bottom-left sub-tab
    const [subTab, setSubTab] = useState<'bundled' | 'rooms'>('bundled');

    // Right detail panel mode
    const [mode, setMode] = useState<FormMode>('view');
    const priceInputRef = useRef<HTMLInputElement>(null);
    const importInputRef = useRef<HTMLInputElement>(null);

    const filteredRows = useMemo(() => {
        const cf = codeFilter.trim().toLowerCase();
        const bf = bytFilter.trim().toLowerCase();
        const nf = nameFilter.trim().toLowerCase();
        const uf = unitFilter.trim().toLowerCase();

        return page.data.filter((row) => {
            if (groupFilter && String(row.nhom_id) !== groupFilter)
                return false;
            if (statusFilter === '1' && !row.trangthai) return false;
            if (statusFilter === '0' && row.trangthai) return false;
            if (cf && !row.madichvu.toLowerCase().includes(cf)) return false;
            if (bf && !row.madichvu.toLowerCase().includes(bf)) return false;
            if (nf && !row.tendichvu.toLowerCase().includes(nf)) return false;
            if (uf && !row.donvitinh.toLowerCase().includes(uf)) return false;
            return true;
        });
    }, [
        page.data,
        groupFilter,
        statusFilter,
        codeFilter,
        bytFilter,
        nameFilter,
        unitFilter,
    ]);

    const groupedRows = useMemo(() => {
        const map = new Map<string, ServiceRow[]>();
        for (const row of filteredRows) {
            const key = row.tennhom || 'Chưa phân nhóm';
            const list = map.get(key) ?? [];
            list.push(row);
            map.set(key, list);
        }
        return Array.from(map.entries());
    }, [filteredRows]);

    const selectedRow = useMemo(
        () =>
            page.data.find((row) => row.id === selectedId) ??
            filteredRows[0] ??
            null,
        [page.data, selectedId, filteredRows],
    );

    const isEditing = mode !== 'view';
    const formRow = mode === 'create' ? null : selectedRow;
    const formKey = `${mode}-${formRow?.id ?? 'new'}`;

    const allChecked =
        filteredRows.length > 0 &&
        filteredRows.every((r) => checkedIds.includes(r.id));

    function toggleAllChecked() {
        if (allChecked) {
            setCheckedIds([]);
        } else {
            setCheckedIds(filteredRows.map((r) => r.id));
        }
    }

    function toggleGroupCollapse(groupName: string) {
        setCollapsedGroups((current) =>
            current.includes(groupName)
                ? current.filter((g) => g !== groupName)
                : [...current, groupName],
        );
    }

    function handleExportCsv() {
        const header = [
            'Mã DV',
            'Mã DMBYT',
            'Tên DV',
            'Đơn vị',
            'Giá DV',
            'Nhóm',
            'Trạng thái',
        ];
        const lines = filteredRows.map((r) =>
            [
                r.madichvu,
                r.madichvu,
                r.tendichvu,
                r.donvitinh,
                String(r.gia),
                r.tennhom,
                r.trangthai ? 'Đang sử dụng' : 'Ngừng sử dụng',
            ]
                .map((v) => `"${v.replaceAll('"', '""')}"`)
                .join(','),
        );
        const csv = `\uFEFF${header.join(',')}\n${lines.join('\n')}`;
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'danh-muc-dich-vu.csv';
        a.click();
        URL.revokeObjectURL(url);
        toast.success(`Đã xuất ${filteredRows.length} dịch vụ ra tệp CSV.`);
    }

    function startEditPrice() {
        if (!selectedRow) return;
        setMode('edit');
        window.setTimeout(() => {
            priceInputRef.current?.focus();
            priceInputRef.current?.select();
        }, 40);
    }

    return (
        <div className="sc-root">
            {!groups.length && (
                <p className="his-help">
                    Hãy{' '}
                    <Link
                        className="his-source"
                        href={`${catalogUrl}?loai=nhom`}
                    >
                        tạo nhóm dịch vụ
                    </Link>{' '}
                    trước khi thêm dịch vụ mới.
                </p>
            )}

            {/* Top Filter Strip */}
            <div className="sc-filter-bar">
                <label className="sc-filter-item">
                    <span className="sc-filter-label">Nhóm</span>
                    <select
                        className="sc-select"
                        value={groupFilter}
                        onChange={(e) => setGroupFilter(e.target.value)}
                    >
                        <option value="">Tất cả</option>
                        {groups.map((g) => (
                            <option key={g.id} value={g.id}>
                                {g.tennhom}
                            </option>
                        ))}
                    </select>
                </label>

                <label className="sc-filter-item">
                    <span className="sc-filter-label">
                        Trạng thái <em className="sc-req">*</em>
                    </span>
                    <select
                        className="sc-select"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                    >
                        <option value="1">Đang sử dụng</option>
                        <option value="0">Ngừng sử dụng</option>
                        <option value="">Tất cả</option>
                    </select>
                </label>
            </div>

            {/* Master-Detail Split Layout */}
            <div className="sc-split">
                {/* LEFT COLUMN: Service List + Bundled Services / Rooms */}
                <div className="sc-left">
                    <section
                        className="sc-card"
                        aria-labelledby="sc-list-title"
                    >
                        <div className="sc-panel-bar">
                            <h2 id="sc-list-title" className="sc-panel-title">
                                DANH SÁCH DỊCH VỤ
                            </h2>
                            <div className="sc-panel-actions">
                                <button
                                    type="button"
                                    className="sc-btn sc-btn--outline-primary"
                                    onClick={() =>
                                        importInputRef.current?.click()
                                    }
                                >
                                    <Upload size={14} aria-hidden="true" />
                                    <span>Import DSDV</span>
                                </button>
                                <input
                                    ref={importInputRef}
                                    type="file"
                                    accept=".xlsx,.xls,.csv"
                                    hidden
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file)
                                            toast.info(
                                                `Đã chọn tệp "${file.name}". Chức năng Import DSDV chưa kết nối backend.`,
                                            );
                                        e.target.value = '';
                                    }}
                                />
                                <button
                                    type="button"
                                    className="sc-btn sc-btn--outline-primary"
                                    disabled={!selectedRow}
                                    onClick={() =>
                                        selectedRow && setMode('edit')
                                    }
                                >
                                    Update DV
                                </button>
                                <button
                                    type="button"
                                    className="sc-btn sc-btn--outline-primary"
                                    disabled={!filteredRows.length}
                                    onClick={handleExportCsv}
                                >
                                    <Download size={14} aria-hidden="true" />
                                    <span>Xuất DSDV</span>
                                </button>
                            </div>
                        </div>

                        <div
                            className="sc-table-scroll"
                            role="region"
                            aria-label="Bảng danh sách dịch vụ"
                            tabIndex={0}
                        >
                            <table className="sc-table">
                                <thead>
                                    <tr>
                                        <th
                                            scope="col"
                                            className="sc-col-check"
                                        >
                                            <input
                                                type="checkbox"
                                                aria-label="Chọn tất cả dịch vụ"
                                                checked={allChecked}
                                                onChange={toggleAllChecked}
                                            />
                                        </th>
                                        <th
                                            scope="col"
                                            style={{ minWidth: '92px' }}
                                        >
                                            Mã Dịch vụ
                                        </th>
                                        <th
                                            scope="col"
                                            style={{ minWidth: '210px' }}
                                        >
                                            Tên dịch vụ
                                        </th>
                                        <th
                                            scope="col"
                                            style={{ minWidth: '68px' }}
                                        >
                                            Đơn vị tính
                                        </th>
                                        <th
                                            scope="col"
                                            className="is-num"
                                            style={{ minWidth: '90px' }}
                                        >
                                            Giá dịch vụ
                                        </th>
                                        <th
                                            scope="col"
                                            style={{ minWidth: '108px' }}
                                        >
                                            Trạng thái
                                        </th>
                                    </tr>
                                    <tr className="sc-filter-row">
                                        <th className="sc-col-check" />
                                        <th>
                                            <input
                                                className="sc-col-filter"
                                                placeholder="Tìm"
                                                aria-label="Lọc Mã DV"
                                                value={codeFilter}
                                                onChange={(e) =>
                                                    setCodeFilter(
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        </th>
                                        <th>
                                            <input
                                                className="sc-col-filter"
                                                placeholder="Tìm"
                                                aria-label="Lọc Mã DMBYT"
                                                value={bytFilter}
                                                onChange={(e) =>
                                                    setBytFilter(e.target.value)
                                                }
                                            />
                                        </th>
                                        <th>
                                            <input
                                                className="sc-col-filter"
                                                placeholder="Tìm"
                                                aria-label="Lọc Tên DV"
                                                value={nameFilter}
                                                onChange={(e) =>
                                                    setNameFilter(
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        </th>
                                        <th>
                                            <input
                                                className="sc-col-filter"
                                                placeholder="Tìm"
                                                aria-label="Lọc Đơn vị"
                                                value={unitFilter}
                                                onChange={(e) =>
                                                    setUnitFilter(
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                        </th>
                                        <th colSpan={3} />
                                    </tr>
                                </thead>
                                <tbody>
                                    {groupedRows.map(([groupName, rows]) => {
                                        const isCollapsed =
                                            collapsedGroups.includes(groupName);
                                        return (
                                            <FragmentGroup
                                                key={groupName}
                                                groupName={groupName}
                                                rows={rows}
                                                collapsed={isCollapsed}
                                                onToggle={() =>
                                                    toggleGroupCollapse(
                                                        groupName,
                                                    )
                                                }
                                                selectedId={
                                                    selectedRow?.id ?? null
                                                }
                                                checkedIds={checkedIds}
                                                onSelect={(row) => {
                                                    setSelectedId(row.id);
                                                    setMode('view');
                                                }}
                                                onDoubleClick={(row) => {
                                                    setSelectedId(row.id);
                                                    setMode('edit');
                                                }}
                                                onCheck={(id) =>
                                                    setCheckedIds((current) =>
                                                        current.includes(id)
                                                            ? current.filter(
                                                                  (x) =>
                                                                      x !== id,
                                                              )
                                                            : [...current, id],
                                                    )
                                                }
                                            />
                                        );
                                    })}
                                    {filteredRows.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={8}
                                                className="sc-empty"
                                            >
                                                Chưa có dịch vụ phù hợp với bộ
                                                lọc.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="sc-table-footer">
                            <span className="sc-footer-count">
                                Hiển thị {filteredRows.length} / {page.total}{' '}
                                dịch vụ
                            </span>
                            <CatalogPager page={page} />
                        </div>
                    </section>

                    {/* Bottom-Left Sub-Tabs: Dịch vụ đi kèm / Phòng thực hiện */}
                    <section
                        className="sc-card"
                        aria-label="Thông tin liên kết dịch vụ"
                    >
                        <div className="sc-subtabs" role="tablist">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={subTab === 'bundled'}
                                className={
                                    subTab === 'bundled'
                                        ? 'sc-subtab is-active'
                                        : 'sc-subtab'
                                }
                                onClick={() => setSubTab('bundled')}
                            >
                                Dịch vụ đi kèm (Gói khám)
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={subTab === 'rooms'}
                                className={
                                    subTab === 'rooms'
                                        ? 'sc-subtab is-active'
                                        : 'sc-subtab'
                                }
                                onClick={() => setSubTab('rooms')}
                            >
                                Phòng thực hiện
                            </button>
                        </div>

                        <div className="sc-panel-bar">
                            <h3 className="sc-panel-title">
                                {subTab === 'bundled'
                                    ? 'DANH SÁCH DỊCH VỤ ĐI KÈM'
                                    : 'DANH SÁCH PHÒNG THỰC HIỆN'}
                            </h3>
                            <button
                                type="button"
                                className="sc-btn sc-btn--primary"
                                disabled={!selectedRow}
                                onClick={() =>
                                    toast.info(
                                        subTab === 'bundled'
                                            ? 'Tính năng chỉ định dịch vụ đi kèm chưa kết nối backend.'
                                            : 'Tính năng gán phòng thực hiện chưa kết nối backend.',
                                    )
                                }
                            >
                                {subTab === 'bundled'
                                    ? 'Chỉ định dịch vụ'
                                    : 'Thêm phòng thực hiện'}
                            </button>
                        </div>

                        <div className="sc-subtable-scroll">
                            <table className="sc-table">
                                <thead>
                                    <tr>
                                        <th
                                            scope="col"
                                            style={{ width: '56px' }}
                                        >
                                            STT
                                        </th>
                                        <th scope="col">
                                            {subTab === 'bundled'
                                                ? 'Mã DV'
                                                : 'Mã phòng'}
                                        </th>
                                        <th scope="col">
                                            {subTab === 'bundled'
                                                ? 'Tên DV'
                                                : 'Tên phòng'}
                                        </th>
                                        <th scope="col">
                                            {subTab === 'bundled'
                                                ? 'Phòng dịch vụ'
                                                : 'Khoa'}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td colSpan={4} className="sc-empty">
                                            {selectedRow
                                                ? subTab === 'bundled'
                                                    ? `Chưa có dịch vụ đi kèm cho ${selectedRow.madichvu}.`
                                                    : `Chưa cấu hình phòng thực hiện cho ${selectedRow.madichvu}.`
                                                : 'Chọn một dịch vụ để xem thông tin.'}
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>

                {/* RIGHT COLUMN: THÔNG TIN CHI TIẾT (Connected to Laravel Inertia Form) */}
                <section
                    className="sc-card sc-detail"
                    aria-labelledby="sc-detail-title"
                >
                    <div className="sc-panel-bar">
                        <div className="sc-detail-head">
                            <h2 id="sc-detail-title" className="sc-panel-title">
                                THÔNG TIN CHI TIẾT
                            </h2>
                            <span className={`sc-mode-badge sc-mode--${mode}`}>
                                {mode === 'view'
                                    ? 'Xem chi tiết'
                                    : mode === 'create'
                                      ? 'Thêm mới'
                                      : mode === 'copy'
                                        ? 'Sao chép'
                                        : 'Đang chỉnh sửa'}
                            </span>
                        </div>
                    </div>

                    <Form
                        key={formKey}
                        action={`${catalogUrl}/dich-vu${mode === 'edit' && formRow ? `/${formRow.id}` : ''}`}
                        method={mode === 'edit' ? 'patch' : 'post'}
                        headers={hisClinicHeaders(adminClinic?.id)}
                        onSuccess={() => setMode('view')}
                        className="sc-detail-form"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="sc-detail-scroll">
                                    <h3 className="sc-section-heading">
                                        Thông tin chung:
                                    </h3>

                                    <div className="sc-form-grid">
                                        <div className="sc-form-row">
                                            <label
                                                className="sc-field-label"
                                                htmlFor="sc-madichvu"
                                            >
                                                Mã dịch vụ{' '}
                                                <em className="sc-req">*</em>
                                            </label>
                                            <div className="sc-field-control">
                                                <input
                                                    id="sc-madichvu"
                                                    name="madichvu"
                                                    className="sc-input"
                                                    maxLength={30}
                                                    required
                                                    readOnly={!isEditing}
                                                    defaultValue={
                                                        mode === 'copy' &&
                                                        formRow
                                                            ? `${formRow.madichvu}_COPY`.slice(
                                                                  0,
                                                                  30,
                                                              )
                                                            : (formRow?.madichvu ??
                                                              '')
                                                    }
                                                />
                                                <InputError
                                                    message={errors.madichvu}
                                                />
                                            </div>
                                        </div>

                                        <div className="sc-form-row">
                                            <label
                                                className="sc-field-label"
                                                htmlFor="sc-nhom"
                                            >
                                                Mã nhóm{' '}
                                                <em className="sc-req">*</em>
                                            </label>
                                            <div className="sc-field-control">
                                                <select
                                                    id="sc-nhom"
                                                    name="nhom_id"
                                                    className="sc-select"
                                                    required
                                                    disabled={!isEditing}
                                                    defaultValue={
                                                        formRow?.nhom_id ??
                                                        groups[0]?.id ??
                                                        ''
                                                    }
                                                >
                                                    <option value="">
                                                        Chọn nhóm dịch vụ
                                                    </option>
                                                    {groups.map((group) => (
                                                        <option
                                                            key={group.id}
                                                            value={group.id}
                                                        >
                                                            {group.manhom} ·{' '}
                                                            {group.tennhom}
                                                        </option>
                                                    ))}
                                                </select>
                                                <InputError
                                                    message={errors.nhom_id}
                                                />
                                            </div>
                                        </div>

                                        <div className="sc-form-row">
                                            <label className="sc-field-label">
                                                Mã (DMBYT)
                                            </label>
                                            <div className="sc-field-control">
                                                <input
                                                    className="sc-input"
                                                    readOnly={!isEditing}
                                                    defaultValue={
                                                        formRow?.madichvu ?? ''
                                                    }
                                                    placeholder="Nhập"
                                                />
                                            </div>
                                        </div>

                                        <div className="sc-form-row">
                                            <label className="sc-field-label">
                                                STT (DMBYT)
                                            </label>
                                            <div className="sc-field-control">
                                                <input
                                                    className="sc-input"
                                                    readOnly={!isEditing}
                                                    placeholder="Nhập"
                                                />
                                            </div>
                                        </div>

                                        <div className="sc-form-row sc-form-row--full">
                                            <label
                                                className="sc-field-label"
                                                htmlFor="sc-tendichvu"
                                            >
                                                Tên dịch vụ{' '}
                                                <em className="sc-req">*</em>
                                            </label>
                                            <div className="sc-field-control">
                                                <input
                                                    id="sc-tendichvu"
                                                    name="tendichvu"
                                                    className="sc-input"
                                                    maxLength={255}
                                                    required
                                                    readOnly={!isEditing}
                                                    defaultValue={
                                                        mode === 'copy' &&
                                                        formRow
                                                            ? `${formRow.tendichvu} (Bản sao)`
                                                            : (formRow?.tendichvu ??
                                                              '')
                                                    }
                                                />
                                                <InputError
                                                    message={errors.tendichvu}
                                                />
                                            </div>
                                        </div>

                                        <div className="sc-form-row sc-form-row--full">
                                            <label className="sc-field-label">
                                                Tên BHYT
                                            </label>
                                            <div className="sc-field-control">
                                                <input
                                                    className="sc-input"
                                                    readOnly={!isEditing}
                                                    defaultValue={
                                                        formRow?.tendichvu ?? ''
                                                    }
                                                    placeholder="Nhập"
                                                />
                                            </div>
                                        </div>

                                        <div className="sc-form-row sc-form-row--full">
                                            <label className="sc-field-label">
                                                Tên nhân dân
                                            </label>
                                            <div className="sc-field-control">
                                                <input
                                                    className="sc-input"
                                                    readOnly={!isEditing}
                                                    defaultValue={
                                                        formRow?.tendichvu ?? ''
                                                    }
                                                    placeholder="Nhập"
                                                />
                                            </div>
                                        </div>

                                        <div className="sc-form-row">
                                            <label
                                                className="sc-field-label"
                                                htmlFor="sc-donvitinh"
                                            >
                                                Đơn vị tính{' '}
                                                <em className="sc-req">*</em>
                                            </label>
                                            <div className="sc-field-control">
                                                <input
                                                    id="sc-donvitinh"
                                                    name="donvitinh"
                                                    className="sc-input"
                                                    maxLength={50}
                                                    required
                                                    readOnly={!isEditing}
                                                    defaultValue={
                                                        formRow?.donvitinh ??
                                                        'Lần'
                                                    }
                                                />
                                                <InputError
                                                    message={errors.donvitinh}
                                                />
                                            </div>
                                        </div>

                                        <div className="sc-form-row">
                                            <label
                                                className="sc-field-label"
                                                htmlFor="sc-gia"
                                            >
                                                Giá dịch vụ (đ){' '}
                                                <em className="sc-req">*</em>
                                            </label>
                                            <div className="sc-field-control">
                                                <input
                                                    id="sc-gia"
                                                    ref={priceInputRef}
                                                    name="gia"
                                                    type="number"
                                                    min="0"
                                                    max="9999999999999.99"
                                                    step="0.01"
                                                    className="sc-input is-num"
                                                    required
                                                    readOnly={!isEditing}
                                                    defaultValue={
                                                        formRow?.gia ?? '0'
                                                    }
                                                />
                                                <InputError
                                                    message={errors.gia}
                                                />
                                            </div>
                                        </div>

                                        <div className="sc-form-row">
                                            <label
                                                className="sc-field-label"
                                                htmlFor="sc-trangthai"
                                            >
                                                Trạng thái{' '}
                                                <em className="sc-req">*</em>
                                            </label>
                                            <div className="sc-field-control">
                                                <select
                                                    id="sc-trangthai"
                                                    name="trangthai"
                                                    className="sc-select"
                                                    required
                                                    disabled={!isEditing}
                                                    defaultValue={
                                                        formRow?.trangthai ===
                                                        false
                                                            ? '0'
                                                            : '1'
                                                    }
                                                >
                                                    <option value="1">
                                                        Đang sử dụng
                                                    </option>
                                                    <option value="0">
                                                        Ngừng sử dụng
                                                    </option>
                                                </select>
                                                <InputError
                                                    message={errors.trangthai}
                                                />
                                            </div>
                                        </div>

                                        <div className="sc-form-row">
                                            <label className="sc-field-label">
                                                Loại gói
                                            </label>
                                            <div className="sc-field-control">
                                                <select
                                                    className="sc-select"
                                                    disabled={!isEditing}
                                                    defaultValue="normal"
                                                >
                                                    <option value="normal">
                                                        Bình thường
                                                    </option>
                                                    <option value="package">
                                                        Gói khám
                                                    </option>
                                                </select>
                                            </div>
                                        </div>

                                        <div className="sc-form-row">
                                            <label className="sc-field-label">
                                                Quyết định
                                            </label>
                                            <div className="sc-field-control">
                                                <input
                                                    className="sc-input"
                                                    readOnly={!isEditing}
                                                    placeholder="Nhập"
                                                />
                                            </div>
                                        </div>

                                        <div className="sc-form-row">
                                            <label className="sc-field-label">
                                                Ngày công bố
                                            </label>
                                            <div className="sc-field-control">
                                                <input
                                                    className="sc-input"
                                                    type="date"
                                                    readOnly={!isEditing}
                                                />
                                            </div>
                                        </div>

                                        <div className="sc-form-row">
                                            <label className="sc-field-label">
                                                Mã BYT mẫu 21
                                            </label>
                                            <div className="sc-field-control">
                                                <input
                                                    className="sc-input"
                                                    readOnly={!isEditing}
                                                    defaultValue={
                                                        formRow?.madichvu ?? ''
                                                    }
                                                    placeholder="Nhập"
                                                />
                                            </div>
                                        </div>

                                        <div className="sc-form-row">
                                            <label className="sc-field-label">
                                                Thông tư 37
                                            </label>
                                            <div className="sc-field-control">
                                                <input
                                                    className="sc-input"
                                                    readOnly={!isEditing}
                                                    placeholder="Nhập"
                                                />
                                            </div>
                                        </div>

                                        <div className="sc-form-row sc-form-row--full">
                                            <label className="sc-field-label">
                                                Nhóm BHYT
                                            </label>
                                            <div className="sc-field-control">
                                                <input
                                                    className="sc-input"
                                                    readOnly
                                                    defaultValue={
                                                        formRow?.tennhom ?? ''
                                                    }
                                                    placeholder="Theo nhóm dịch vụ"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Bottom Action Bar matching screenshot */}
                                <div className="sc-detail-actions">
                                    <div className="sc-action-row">
                                        <button
                                            type="button"
                                            className="sc-btn sc-btn--primary"
                                            disabled={
                                                !groups.length || isEditing
                                            }
                                            onClick={() => setMode('create')}
                                        >
                                            Thêm
                                        </button>
                                        <button
                                            type="submit"
                                            className="sc-btn sc-btn--primary"
                                            disabled={!isEditing || processing}
                                            aria-busy={processing}
                                        >
                                            {processing && (
                                                <Spinner aria-hidden="true" />
                                            )}
                                            <span>
                                                {processing
                                                    ? 'Đang lưu…'
                                                    : 'Lưu (F4)'}
                                            </span>
                                        </button>
                                        <button
                                            type="button"
                                            className="sc-btn sc-btn--primary"
                                            disabled={!selectedRow || isEditing}
                                            onClick={() => setMode('edit')}
                                        >
                                            Sửa
                                        </button>
                                        <button
                                            type="button"
                                            className="sc-btn sc-btn--outline-primary"
                                            disabled={!selectedRow || isEditing}
                                            onClick={startEditPrice}
                                        >
                                            Sửa giá mới
                                        </button>
                                        <button
                                            type="button"
                                            className="sc-btn sc-btn--outline-primary"
                                            disabled={!selectedRow || isEditing}
                                            onClick={() => setMode('copy')}
                                        >
                                            Sao chép
                                        </button>
                                        <button
                                            type="button"
                                            className="sc-btn"
                                            disabled={!isEditing || processing}
                                            onClick={() => setMode('view')}
                                        >
                                            Hủy
                                        </button>
                                        <button
                                            type="button"
                                            className="sc-btn sc-btn--danger-solid"
                                            disabled={!selectedRow || isEditing}
                                            onClick={() =>
                                                toast.info(
                                                    'Để đảm bảo toàn vẹn lịch sử khám, hãy chuyển Trạng thái sang "Ngừng sử dụng" khi sửa dịch vụ.',
                                                )
                                            }
                                        >
                                            Xóa
                                        </button>
                                    </div>
                                </div>
                            </>
                        )}
                    </Form>
                </section>
            </div>
        </div>
    );
}

function FragmentGroup({
    groupName,
    rows,
    collapsed,
    onToggle,
    selectedId,
    checkedIds,
    onSelect,
    onDoubleClick,
    onCheck,
}: {
    groupName: string;
    rows: ServiceRow[];
    collapsed: boolean;
    onToggle: () => void;
    selectedId: number | null;
    checkedIds: number[];
    onSelect: (row: ServiceRow) => void;
    onDoubleClick: (row: ServiceRow) => void;
    onCheck: (id: number) => void;
}) {
    return (
        <>
            <tr className="sc-group-row">
                <td colSpan={8}>
                    <button
                        type="button"
                        className="sc-group-toggle"
                        onClick={onToggle}
                        aria-expanded={!collapsed}
                    >
                        {collapsed ? (
                            <ChevronRight size={14} aria-hidden="true" />
                        ) : (
                            <ChevronDown size={14} aria-hidden="true" />
                        )}
                        <span>{groupName}</span>
                        <span className="sc-group-count">({rows.length})</span>
                    </button>
                </td>
            </tr>
            {!collapsed &&
                rows.map((row) => {
                    const isSelected = selectedId === row.id;
                    return (
                        <tr
                            key={row.id}
                            className={isSelected ? 'is-selected' : undefined}
                            onClick={() => onSelect(row)}
                            onDoubleClick={() => onDoubleClick(row)}
                        >
                            <td
                                className="sc-col-check"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <input
                                    type="checkbox"
                                    aria-label={`Chọn dịch vụ ${row.madichvu}`}
                                    checked={checkedIds.includes(row.id)}
                                    onChange={() => onCheck(row.id)}
                                />
                            </td>
                            <td>{row.madichvu}</td>
                            <td>{row.madichvu}</td>
                            <td className="sc-cell-wrap">{row.tendichvu}</td>
                            <td>{row.donvitinh}</td>
                            <td className="is-num">
                                {money.format(Number(row.gia))}
                            </td>
                            <td className="is-num">
                                {money.format(Number(row.gia))}
                            </td>
                            <td>
                                <span
                                    className={
                                        row.trangthai
                                            ? 'sc-status is-active'
                                            : 'sc-status is-inactive'
                                    }
                                >
                                    {row.trangthai
                                        ? 'Đang sử dụng'
                                        : 'Ngừng sử dụng'}
                                </span>
                            </td>
                        </tr>
                    );
                })}
        </>
    );
}
