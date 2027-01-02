import { showAmount } from '../exam-orders';
import type { DrugCatalogRow, DrugDraft, DrugOrder } from '../exam-orders';

const doseTimes = [
    ['lieusang', 'Sáng'],
    ['lieutrua', 'Trưa'],
    ['lieuchieu', 'Chiều'],
    ['lieutoi', 'Tối'],
] as const;
const doseNumber = new Intl.NumberFormat('vi-VN', {
    useGrouping: false,
    maximumFractionDigits: 3,
});

export function formatPrescriptionUsage(
    row: DrugDraft,
    unit = row.donvi ?? '',
): string {
    return doseTimes
        .flatMap(([field, label]) => {
            const quantity = Number(row[field]);
            if (!Number.isFinite(quantity) || quantity <= 0) return [];

            return [
                [label, doseNumber.format(quantity), unit.trim()]
                    .filter(Boolean)
                    .join(' '),
            ];
        })
        .join(', ');
}

export function withPrescriptionUsage(
    current: DrugDraft,
    change: Partial<DrugDraft>,
    catalogUnit?: string,
): DrugDraft {
    const next = { ...current, ...change };
    if ('donvi' in change || doseTimes.some(([field]) => field in change)) {
        const generated = formatPrescriptionUsage(next, catalogUnit);
        if (
            generated ||
            current.cachdung === formatPrescriptionUsage(current, catalogUnit)
        ) {
            next.cachdung = generated;
        }
    }

    return next;
}

export function fromSaved(row: DrugOrder['rows'][number]): DrugDraft {
    return {
        thuoc_id: row.thuoc_id,
        duongdung: row.duongdung ?? '',
        songay: String(row.songay ?? ''),
        ...(row.thuoc_id === null
            ? {
                  tenthuoc: row.tenthuoc,
                  donvi: row.donvi,
                  dongia: row.dongia ?? '',
              }
            : {}),
        lieusang: String(row.lieusang ?? ''),
        lieutrua: String(row.lieutrua ?? ''),
        lieuchieu: String(row.lieuchieu ?? ''),
        lieutoi: String(row.lieutoi ?? ''),
        soluong: String(row.soluong ?? ''),
        lieudung: row.lieudung ?? '',
        cachdung: row.cachdung ?? '',
        ghichu: row.ghichu ?? '',
    };
}

export function prescriptionLineAmount(
    price: string | number | null | undefined,
    quantity: string,
): number | null {
    if (price == null || price === '' || quantity === '') return null;
    const amount = Number(price) * Number(quantity);

    return Number.isFinite(amount)
        ? Math.round((amount + Number.EPSILON * amount) * 100) / 100
        : null;
}

export function PrescriptionTableHeader({
    showRemove = true,
}: {
    showRemove?: boolean;
}) {
    const required = (label: string) => (
        <>
            {label}
            <span className="req-star">*</span>
        </>
    );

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

export function PrescriptionDetailRow({
    row,
    position,
}: {
    row: DrugOrder['rows'][number];
    position: number;
}) {
    const values = [
        position + 1,
        row.mathuoc ? `${row.mathuoc} — ${row.tenthuoc}` : row.tenthuoc,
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
                <td
                    key={index}
                    className={
                        index >= 4 && index <= 11
                            ? 'text-right whitespace-nowrap'
                            : undefined
                    }
                >
                    {value === null || value === undefined || value === ''
                        ? '—'
                        : value}
                </td>
            ))}
        </tr>
    );
}

export function PrescriptionRow({
    row,
    position,
    catalog,
    saved,
    disabled,
    onChange,
    onRemove,
}: {
    row: DrugDraft;
    position: number;
    catalog: DrugCatalogRow[];
    saved?: DrugOrder['rows'][number];
    disabled: boolean;
    onChange?: (change: Partial<DrugDraft>) => void;
    onRemove?: () => void;
}) {
    const drug = catalog.find(({ id }) => id === row.thuoc_id);
    const manual = row.thuoc_id === null;
    const price = manual ? row.dongia : saved ? saved.dongia : drug?.gia_ban;
    const routes = Array.from(
        new Set(
            [
                drug?.duongdung,
                row.duongdung,
                'Uống',
                'Tiêm',
                'Bôi ngoài',
            ].filter(Boolean),
        ),
    );
    const catalogUnit = manual ? undefined : (saved?.donvi ?? drug?.donvi);

    return (
        <tr>
            <td>
                <button
                    type="button"
                    className="icd-chip__btn"
                    style={{ color: '#ff4d4f' }}
                    disabled={disabled}
                    onClick={onRemove}
                    title="Xóa dòng"
                >
                    🗑
                </button>
            </td>
            <td>{position + 1}</td>
            <td>
                {manual ? (
                    <input
                        className="his-input"
                        style={{ minWidth: '200px' }}
                        value={row.tenthuoc ?? ''}
                        maxLength={255}
                        disabled={disabled}
                        aria-label="Tên thuốc"
                        onChange={(event) =>
                            onChange?.({ tenthuoc: event.target.value })
                        }
                    />
                ) : (
                    <select
                        className="his-select"
                        style={{ minWidth: '200px' }}
                        value={row.thuoc_id || ''}
                        disabled={disabled}
                        aria-label={`Thuốc, vật tư dòng ${position + 1}`}
                        onChange={(event) => {
                            const selected = catalog.find(
                                ({ id }) => id === Number(event.target.value),
                            );
                            onChange?.({
                                thuoc_id: selected?.id ?? 0,
                                duongdung: selected?.duongdung ?? '',
                                cachdung:
                                    formatPrescriptionUsage(
                                        row,
                                        selected?.donvi,
                                    ) ||
                                    selected?.cachdung ||
                                    '',
                            });
                        }}
                    >
                        <option value="">Chọn thuốc, vật tư</option>
                        {saved && (disabled || !drug) && (
                            <option value={saved.thuoc_id ?? ''}>
                                {saved.mathuoc} — {saved.tenthuoc}
                            </option>
                        )}
                        {(!disabled || !saved) &&
                            catalog.map((item) => (
                                <option key={item.id} value={item.id}>
                                    {item.mathuoc} — {item.tenthuoc}
                                </option>
                            ))}
                    </select>
                )}
            </td>
            <td>
                {manual ? (
                    <input
                        className="his-input"
                        style={{ width: '74px' }}
                        disabled={disabled}
                        value={row.donvi ?? ''}
                        maxLength={50}
                        aria-label="Đơn vị"
                        onChange={(event) =>
                            onChange?.(
                                withPrescriptionUsage(row, {
                                    donvi: event.target.value,
                                }),
                            )
                        }
                    />
                ) : (
                    <select
                        className="his-select"
                        style={{ minWidth: '74px' }}
                        disabled
                        aria-label="Đơn vị"
                    >
                        <option>{saved?.donvi ?? drug?.donvi ?? '—'}</option>
                    </select>
                )}
            </td>
            <td>
                <select
                    className="his-select"
                    style={{ minWidth: '84px' }}
                    value={row.duongdung}
                    disabled={disabled}
                    aria-label="Đường dùng"
                    onChange={(event) =>
                        onChange?.({ duongdung: event.target.value })
                    }
                >
                    <option value="">Chọn</option>
                    {routes.map((route) => (
                        <option key={route}>{route}</option>
                    ))}
                </select>
            </td>
            <td>
                <input
                    className="his-input"
                    type="number"
                    min="1"
                    value={row.songay}
                    disabled={disabled}
                    aria-label="Số ngày"
                    style={{ width: '62px' }}
                    onChange={(event) =>
                        onChange?.({ songay: event.target.value })
                    }
                />
            </td>
            {doseTimes.map(([field, label]) => (
                <td key={field}>
                    <input
                        className="his-input"
                        type="number"
                        min="0"
                        step="0.001"
                        value={row[field]}
                        disabled={disabled}
                        aria-label={label}
                        style={{ width: '52px' }}
                        onChange={(event) =>
                            onChange?.(
                                withPrescriptionUsage(
                                    row,
                                    { [field]: event.target.value },
                                    catalogUnit,
                                ),
                            )
                        }
                    />
                </td>
            ))}
            <td>
                <input
                    className="his-input"
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={row.soluong}
                    disabled={disabled}
                    aria-label="Số lượng"
                    style={{ width: '62px' }}
                    onChange={(event) =>
                        onChange?.({ soluong: event.target.value })
                    }
                />
            </td>
            <td>
                {manual && !disabled ? (
                    <input
                        className="his-input"
                        type="number"
                        min="0"
                        step="0.01"
                        value={row.dongia ?? ''}
                        style={{ width: '100px' }}
                        aria-label="Đơn giá"
                        onChange={(event) =>
                            onChange?.({ dongia: event.target.value })
                        }
                    />
                ) : (
                    <input
                        className="his-input"
                        type="text"
                        value={showAmount(price)}
                        disabled
                        style={{ width: '76px' }}
                        aria-label="Đơn giá"
                    />
                )}
            </td>
            <td>
                <input
                    className="his-input"
                    type="text"
                    value={showAmount(
                        saved && disabled
                            ? saved.thanhtien
                            : prescriptionLineAmount(price, row.soluong),
                    )}
                    disabled
                    style={{ width: '82px' }}
                    aria-label="Thành tiền"
                />
            </td>

            <td>
                <input
                    className="his-input"
                    value={row.lieudung}
                    disabled={disabled}
                    aria-label="Liều dùng"
                    style={{ width: '120px' }}
                    onChange={(event) =>
                        onChange?.({ lieudung: event.target.value })
                    }
                />
            </td>
            <td>
                <input
                    className="his-input"
                    value={row.cachdung}
                    disabled={disabled}
                    aria-label="Cách dùng"
                    style={{ width: '130px' }}
                    onChange={(event) =>
                        onChange?.({ cachdung: event.target.value })
                    }
                />
            </td>
            <td>
                <input
                    className="his-input"
                    value={row.ghichu}
                    disabled={disabled}
                    aria-label="Ghi chú"
                    style={{ width: '110px' }}
                    onChange={(event) =>
                        onChange?.({ ghichu: event.target.value })
                    }
                />
            </td>
        </tr>
    );
}
