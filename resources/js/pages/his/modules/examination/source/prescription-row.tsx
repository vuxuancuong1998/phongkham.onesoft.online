import { showAmount } from '../exam-orders';
import type { DrugCatalogRow, DrugDraft, DrugOrder } from '../exam-orders';

export function fromSaved(row: DrugDraft): DrugDraft {
    return {
        thuoc_id: row.thuoc_id, duongdung: row.duongdung ?? '', songay: String(row.songay ?? ''),
        lieusang: String(row.lieusang ?? ''), lieutrua: String(row.lieutrua ?? ''),
        lieuchieu: String(row.lieuchieu ?? ''), lieutoi: String(row.lieutoi ?? ''),
        soluong: String(row.soluong ?? ''), lieudung: row.lieudung ?? '', cachdung: row.cachdung ?? '', ghichu: row.ghichu ?? '',
    };
}

export function PrescriptionTableHeader({ showRemove = true }: { showRemove?: boolean }) {
    const required = (label: string) => <>{label}<span className="req-star">*</span></>;

    return (
        <thead>
            <tr>
                {showRemove && <th scope="col" aria-label="Xóa dòng" />}
                <th scope="col">STT</th>
                <th scope="col">{required('Tên thuốc')}</th>
                <th scope="col">ĐVT</th>
                <th scope="col">{required('Đường dùng')}</th>
                <th scope="col">{required('Số ngày')}</th>
                <th scope="col">Sáng</th>
                <th scope="col">Trưa</th>
                <th scope="col">Chiều</th>
                <th scope="col">Tối</th>
                <th scope="col">{required('SL')}</th>
                <th scope="col">Đơn giá</th>
                <th scope="col">Thành tiền</th>
                <th scope="col">Liều dùng</th>
                <th scope="col">{required('Cách dùng')}</th>
                <th scope="col">Ghi chú</th>
            </tr>
        </thead>
    );
}

export function PrescriptionDetailRow({ row, position }: { row: DrugOrder['rows'][number]; position: number }) {
    const values = [
        position + 1,
        `${row.mathuoc} — ${row.tenthuoc}`,
        row.donvi,
        row.duongdung,
        row.songay,
        row.lieusang,
        row.lieutrua,
        row.lieuchieu,
        row.lieutoi,
        row.soluong,
        showAmount(row.dongia),
        showAmount(row.thanhtien),
        row.lieudung,
        row.cachdung,
        row.ghichu,
    ];

    return (
        <tr>
            {values.map((value, index) => (
                <td key={index} className={index >= 4 && index <= 11 ? 'whitespace-nowrap text-right' : undefined}>
                    {value === null || value === undefined || value === '' ? '—' : value}
                </td>
            ))}
        </tr>
    );
}

export function PrescriptionRow({ row, position, catalog, saved, disabled, onChange, onRemove }: {
    row: DrugDraft;
    position: number;
    catalog: DrugCatalogRow[];
    saved?: DrugOrder['rows'][number];
    disabled: boolean;
    onChange?: (change: Partial<DrugDraft>) => void;
    onRemove?: () => void;
}) {
    const drug = catalog.find(({ id }) => id === row.thuoc_id);
    const price = saved ? saved.dongia : drug?.gia_ban;
    const routes = Array.from(new Set([drug?.duongdung, row.duongdung, 'Uống', 'Tiêm', 'Bôi ngoài'].filter(Boolean)));
    const doses = [['lieusang', 'Sáng'], ['lieutrua', 'Trưa'], ['lieuchieu', 'Chiều'], ['lieutoi', 'Tối']] as const;

    return (
        <tr>
            <td><button type="button" className="icd-chip__btn" style={{ color: '#ff4d4f' }} disabled={disabled} onClick={onRemove} title="Xóa dòng">🗑</button></td>
            <td>{position + 1}</td>
            <td>
                <select className="his-select" style={{ minWidth: '200px' }} value={row.thuoc_id || ''} disabled={disabled}
                    aria-label={`Thuốc, vật tư dòng ${position + 1}`} onChange={(event) => {
                        const selected = catalog.find(({ id }) => id === Number(event.target.value));
                        onChange?.({ thuoc_id: selected?.id ?? 0, duongdung: selected?.duongdung ?? '', cachdung: selected?.cachdung ?? '' });
                    }}>
                    <option value="">Chọn thuốc, vật tư</option>
                    {saved && (disabled || !drug) && <option value={saved.thuoc_id}>{saved.mathuoc} — {saved.tenthuoc}</option>}
                        {(!disabled || !saved) && catalog.map((item) => <option key={item.id} value={item.id}>{item.mathuoc} — {item.tenthuoc}</option>)}
                </select>
            </td>
            <td><select className="his-select" style={{ minWidth: '74px' }} disabled aria-label="Đơn vị"><option>{saved?.donvi ?? drug?.donvi ?? '—'}</option></select></td>
            <td>
                <select className="his-select" style={{ minWidth: '84px' }} value={row.duongdung} disabled={disabled}
                    aria-label="Đường dùng" onChange={(event) => onChange?.({ duongdung: event.target.value })}>
                    <option value="">Chọn</option>
                    {routes.map((route) => <option key={route}>{route}</option>)}
                </select>
            </td>
            <td><input className="his-input" type="number" min="1" value={row.songay} disabled={disabled} aria-label="Số ngày" style={{ width: '62px' }}
                onChange={(event) => onChange?.({ songay: event.target.value })} /></td>
            {doses.map(([field, label]) => <td key={field}><input className="his-input" type="number" min="0" step="0.001"
                value={row[field]} disabled={disabled} aria-label={label} style={{ width: '52px' }}
                onChange={(event) => onChange?.({ [field]: event.target.value })} /></td>)}
            <td><input className="his-input" type="number" min="0.001" step="0.001" value={row.soluong} disabled={disabled} aria-label="Số lượng"
                style={{ width: '62px' }} onChange={(event) => onChange?.({ soluong: event.target.value })} /></td>
            <td><input className="his-input" type="text" value={showAmount(price)} disabled style={{ width: '76px' }} aria-label="Đơn giá" /></td>
            <td><input className="his-input" type="text" value={showAmount(saved && disabled ? saved.thanhtien : price != null ? Number(price) * Number(row.soluong) : null)} disabled style={{ width: '82px' }} aria-label="Thành tiền" /></td>
            
            <td><input className="his-input" value={row.lieudung} disabled={disabled} aria-label="Liều dùng" style={{ width: '120px' }}
                onChange={(event) => onChange?.({ lieudung: event.target.value })} /></td>
            <td><input className="his-input" value={row.cachdung} disabled={disabled} aria-label="Cách dùng" style={{ width: '130px' }}
                onChange={(event) => onChange?.({ cachdung: event.target.value })} /></td>
            <td><input className="his-input" value={row.ghichu} disabled={disabled} aria-label="Ghi chú" style={{ width: '110px' }}
                onChange={(event) => onChange?.({ ghichu: event.target.value })} /></td>
        </tr>
    );
}
