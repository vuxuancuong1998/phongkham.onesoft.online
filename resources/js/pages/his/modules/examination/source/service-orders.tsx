import { useId, useState } from 'react';
import { Spinner } from '@/components/ui/spinner';
import { DiagnosisChips } from '../diagnosis-chips';
import { diagnosisText, orderSearchText, showAmount } from '../exam-orders';
import type {
    OrderUi,
    ServiceCatalogRow,
    ServiceDraft,
    ServiceOrder,
} from '../exam-orders';
import { CompletedServices } from './completed-services';
import { PendingServices } from './pending-services';

const emptyService = {
    soluong: '1',
    ghichu: '',
    loaimau: '',
    phongthuchien: '',
    vitri_pttt: '',
};
const serviceLabel = (service: ServiceCatalogRow) =>
    `${service.madichvu} — ${service.tendichvu}`;
const categories = ['Xét nghiệm', 'CĐHA', 'PTTT'];
const groupKinds = [
    /xét nghiệm/i,
    /cđha|chẩn đoán hình ảnh/i,
    /pttt|phẫu thuật|thủ thuật/i,
];

export function SourceServiceOrders({
    subTab,
    onSaved,
    onAdd,
    onCancel,
    editing,
    data,
    editable,
    save,
    reload,
    notify,
}: OrderUi & {
    subTab: string;
    onSaved: () => void;
    onAdd: () => void;
    onCancel: () => void;
    editing?: ServiceOrder;
}) {
    const [rows, setRows] = useState<ServiceDraft[]>(
        () =>
            editing?.rows.map((row) => ({
                dichvu_id: row.dichvu_id,
                soluong: String(row.soluong),
                ghichu: row.ghichu ?? '',
                loaimau: row.loaimau ?? '',
                phongthuchien: row.phongthuchien ?? '',
                vitri_pttt: row.vitri_pttt ?? '',
            })) ?? [],
    );
    const [search, setSearch] = useState('');
    const [open, setOpen] = useState(false);
    const [activeChoice, setActiveChoice] = useState(-1);
    const [templateName, setTemplateName] = useState('');
    const [kinds, setKinds] = useState([true, true, true]);
    const [pending, setPending] = useState(false);
    const choicesId = useId();
    const catalog = data?.serviceCatalog ?? [];
    const savedCatalog =
        editing?.rows.map((row) => ({
            id: row.dichvu_id,
            madichvu: row.madichvu,
            tendichvu: row.tendichvu,
            gia: row.dongia,
            tennhom: '',
        })) ?? [];
    const rowCatalog = [...savedCatalog, ...catalog];
    const disabled = !editable || !data || pending;
    const orders =
        data?.orders.filter(
            (order): order is ServiceOrder => order.type === 'dich_vu',
        ) ?? [];
    const choices = catalog.filter(
        (service) =>
            kinds.every(Boolean) ||
            groupKinds.some(
                (pattern, index) =>
                    kinds[index] && pattern.test(service.tennhom),
            ),
    );

    const term = orderSearchText(search);
    const matches = choices
        .filter(
            (service) =>
                !rows.some((row) => row.dichvu_id === service.id) &&
                orderSearchText(serviceLabel(service)).includes(term),
        )
        .slice(0, 30);

    function addService(service: ServiceCatalogRow) {
        if (disabled) return;
        setRows((current) =>
            current.some((row) => row.dichvu_id === service.id)
                ? current
                : [...current, { ...emptyService, dichvu_id: service.id }],
        );
        setSearch('');
        setOpen(false);
        setActiveChoice(-1);
        onAdd();
    }

    async function submit(asTemplate = false, print = false) {
        if (disabled || !rows.length) return;
        setPending(true);
        try {
            await save(
                'dich_vu',
                { rows },
                asTemplate ? templateName.trim() : undefined,
                editing?.id,
                print,
            );
            if (!asTemplate) {
                setRows([]);
                onSaved();
            }
            notify(
                asTemplate
                    ? 'Đã lưu mẫu chỉ định dịch vụ.'
                    : editing
                      ? 'Đã cập nhật phiếu chỉ định dịch vụ.'
                      : 'Đã lưu chỉ định dịch vụ.',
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
                    CHỈ ĐỊNH DỊCH VỤ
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
                        disabled={disabled || !rows.length}
                        aria-busy={pending}
                        onClick={() => void submit()}
                    >
                        {pending && <Spinner aria-hidden="true" />}
                        {pending ? 'Đang lưu…' : 'Lưu (F4)'}
                    </button>
                    <button
                        type="button"
                        className="his-btn his-btn--primary"
                        disabled={disabled || !rows.length}
                        onClick={() => void submit(false, true)}
                    >
                        Lưu và in
                    </button>
                    {/* <button type="button" className="his-btn his-btn--primary" disabled>Lưu và ký số</button> */}
                    <button
                        type="button"
                        className="his-btn"
                        onClick={reload}
                        disabled={!data && !editable}
                    >
                        Làm mới (F5)
                    </button>
                </div>
            </div>
            <div className="kb-panel-body">
                <div className="kb-grid-3">
                    <div className="kb-field">
                        <label className="kb-field__label kb-field__label--sm">
                            Bác Sĩ khám bệnh
                            {/* <span className="req-star">*</span> */}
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
                    <label className="kb-field__label">
                        Chẩn đoán chính
                        {/* <span className="req-star">*</span> */}
                    </label>
                    <input
                        className="his-input"
                        type="text"
                        value={diagnosisText(data?.primary)}
                        disabled
                    />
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

                {/* <div className="kb-grid-3">
                    <div className="kb-field">
                        <label className="kb-field__label kb-field__label--sm">Chọn phiếu mẫu</label>
                        <div className="kb-field__control">
                            <select className="his-select" value={selectedTemplate} disabled={disabled} onChange={(event) => {
                                const value = event.target.value;
                                setSelectedTemplate(value);
                                const template = templates.find(({ id }) => String(id) === value);
                                if (template) setRows(template.rows.map((row) => ({
                                    ...emptyService, dichvu_id: row.dichvu_id,
                                    soluong: String(row.soluong), loaimau: row.loaimau ?? '',
                                })));
                            }}>
                                <option value="">Chọn phiếu mẫu</option>
                                {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                            </select>
                            <button type="button" className="his-btn his-btn--icon-blue" disabled>•••</button>
                        </div>
                    </div>
                   
                    
                </div> */}
                <div className="kb-grid-2">
                    <div className="kb-field">
                        <label className="kb-field__label kb-field__label--sm">
                            Loại dịch vụ
                        </label>
                        <div className="his-check-group">
                            <label className="his-check">
                                <input
                                    type="checkbox"
                                    checked={kinds.every(Boolean)}
                                    onChange={(event) =>
                                        setKinds(
                                            categories.map(
                                                () => event.target.checked,
                                            ),
                                        )
                                    }
                                />
                                Tất cả
                            </label>
                            {categories.map((category, index) => (
                                <label className="his-check" key={category}>
                                    <input
                                        type="checkbox"
                                        checked={kinds[index]}
                                        onChange={(event) =>
                                            setKinds(
                                                kinds.map((value, key) =>
                                                    key === index
                                                        ? event.target.checked
                                                        : value,
                                                ),
                                            )
                                        }
                                    />
                                    {category}
                                </label>
                            ))}
                        </div>
                    </div>
                </div>
                <div className="rx-drug-search">
                    <input
                        className="his-input"
                        type="text"
                        placeholder="Nhập mã hoặc tên dịch vụ cần tìm kiếm để chỉ định"
                        style={{ height: '32px' }}
                        role="combobox"
                        aria-label="Tìm dịch vụ"
                        aria-expanded={open && !disabled}
                        aria-controls={choicesId}
                        aria-activedescendant={
                            open && matches[activeChoice]
                                ? `${choicesId}-${activeChoice}`
                                : undefined
                        }
                        value={search}
                        disabled={disabled}
                        onFocus={() => setOpen(true)}
                        onBlur={() => setOpen(false)}
                        onChange={(event) => {
                            setSearch(event.target.value);
                            setOpen(true);
                            setActiveChoice(-1);
                        }}
                        onKeyDown={(event) => {
                            if (event.key === 'Escape') setOpen(false);
                            if (
                                event.key === 'ArrowDown' ||
                                event.key === 'ArrowUp'
                            ) {
                                event.preventDefault();
                                setOpen(true);
                                setActiveChoice(
                                    event.key === 'ArrowDown'
                                        ? Math.min(
                                              activeChoice + 1,
                                              matches.length - 1,
                                          )
                                        : Math.max(activeChoice - 1, 0),
                                );
                            }
                            if (event.key === 'Enter' && open) {
                                event.preventDefault();
                                const exact = matches.find(
                                    (service) =>
                                        orderSearchText(service.madichvu) ===
                                        term,
                                );
                                const selected =
                                    matches[activeChoice] ??
                                    exact ??
                                    (matches.length === 1
                                        ? matches[0]
                                        : undefined);
                                if (selected) addService(selected);
                            }
                        }}
                    />
                    {open && !disabled && (
                        <div
                            id={choicesId}
                            className="rx-drug-dropdown"
                            role="listbox"
                            aria-label="Dịch vụ tìm thấy"
                        >
                            {matches.map((service, index) => (
                                <button
                                    type="button"
                                    key={service.id}
                                    id={`${choicesId}-${index}`}
                                    role="option"
                                    aria-selected={index === activeChoice}
                                    className={
                                        index === activeChoice
                                            ? 'rx-drug-option is-highlighted'
                                            : 'rx-drug-option'
                                    }
                                    tabIndex={-1}
                                    onMouseDown={(event) =>
                                        event.preventDefault()
                                    }
                                    onClick={() => addService(service)}
                                >
                                    <span className="rx-drug-option__main">
                                        {serviceLabel(service)}
                                    </span>
                                    <span className="rx-drug-option__meta">
                                        {showAmount(service.gia)}
                                    </span>
                                </button>
                            ))}
                            {!matches.length && (
                                <div
                                    className="rx-drug-option"
                                    role="presentation"
                                >
                                    Không tìm thấy dịch vụ phù hợp
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
            <div className="cost-strip">
                <span className="cost-strip__item">
                    Tổng CP:
                    <strong>
                        {showAmount(data?.total)}
                        {data?.totalIncomplete ? ' (tạm tính)' : ''}
                    </strong>
                </span>
            </div>
            <div className="inner-tabs">
                <div className="inner-tabs__list">
                    <button
                        type="button"
                        className={
                            subTab === 'dang-cd'
                                ? 'inner-tab is-active'
                                : 'inner-tab'
                        }
                        aria-pressed={subTab === 'dang-cd'}
                        data-dv-subtab="dang-cd"
                    >
                        Danh sách dịch vụ chỉ định
                    </button>
                    <button
                        type="button"
                        className={
                            subTab === 'da-cd'
                                ? 'inner-tab is-active'
                                : 'inner-tab'
                        }
                        aria-pressed={subTab === 'da-cd'}
                        data-dv-subtab="da-cd"
                    >
                        Danh sách dịch vụ đã chỉ định
                    </button>
                </div>
                <span
                    style={{
                        color: 'var(--his-brand-color)',
                        cursor: 'pointer',
                    }}
                    title="Cài đặt cột"
                >
                    ⋮
                </span>
            </div>
            <div style={{ padding: '10px 12px' }}>
                <div
                    className="his-table-scroll"
                    role="region"
                    aria-label="Bảng dịch vụ chỉ định"
                    tabIndex={0}
                >
                    {subTab === 'dang-cd' ? (
                        <PendingServices
                            rows={rows}
                            catalog={rowCatalog}
                            disabled={disabled}
                            onChange={(id, change) =>
                                setRows((current) =>
                                    current.map((row) =>
                                        row.dichvu_id === id
                                            ? { ...row, ...change }
                                            : row,
                                    ),
                                )
                            }
                            onRemove={(id) =>
                                setRows((current) =>
                                    current.filter(
                                        (row) => row.dichvu_id !== id,
                                    ),
                                )
                            }
                        />
                    ) : (
                        <CompletedServices orders={orders} />
                    )}
                </div>
            </div>
            <div className="template-save-bar">
                <label htmlFor={choicesId + '-template'}>Tên mẫu</label>
                <input
                    id={choicesId + '-template'}
                    className="his-input"
                    type="text"
                    placeholder="Nhập tên mẫu"
                    value={templateName}
                    maxLength={100}
                    disabled={disabled}
                    onChange={(event) => setTemplateName(event.target.value)}
                />
                <button
                    type="button"
                    className="his-btn his-btn--primary his-btn--sm"
                    disabled={disabled || !rows.length || !templateName.trim()}
                    onClick={() => void submit(true)}
                >
                    Lưu mẫu
                </button>
            </div>
        </div>
    );
}
