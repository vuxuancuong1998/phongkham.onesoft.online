import { showAmount } from '../exam-orders';
import type { ServiceCatalogRow, ServiceDraft } from '../exam-orders';

export function PendingServices({
    rows,
    catalog,
    onChange,
    onRemove,
    disabled,
}: {
    rows: ServiceDraft[];
    catalog: ServiceCatalogRow[];
    onChange: (id: number, change: Partial<ServiceDraft>) => void;
    onRemove: (id: number) => void;
    disabled: boolean;
}) {
    return (
        <table className="his-table service-order-table service-order-table--pending">
            <thead>
                <tr>
                    <th />
                    <th>STT</th>
                    <th>Tên dịch vụ</th>
                    <th>SL</th>
                    <th>Ghi chú</th>
                    <th>Đơn giá</th>
                    <th>Thành tiền</th>
                </tr>
            </thead>
            <tbody>
                {!rows.length && (
                    <tr>
                        <td colSpan={7} className="his-table-empty">
                            Không có dữ liệu
                        </td>
                    </tr>
                )}
                {rows.map((row, index) => {
                    const service = catalog.find(
                        ({ id }) => id === row.dichvu_id,
                    );
                    return (
                        <tr key={row.dichvu_id}>
                            <td>
                                <button
                                    type="button"
                                    className="icd-chip__btn"
                                    disabled={disabled}
                                    aria-label="Xóa dòng dịch vụ"
                                    onClick={() => onRemove(row.dichvu_id)}
                                >
                                    ×
                                </button>
                            </td>
                            <td>{index + 1}</td>
                            <td className="service-order-name">
                                {service?.tendichvu ??
                                    'Dịch vụ không còn khả dụng'}
                            </td>

                            <td>
                                <input
                                    className="his-input"
                                    type="number"
                                    min="1"
                                    aria-label="Số lượng dịch vụ"
                                    disabled={disabled}
                                    value={row.soluong}
                                    onChange={(event) =>
                                        onChange(row.dichvu_id, {
                                            soluong: event.target.value,
                                        })
                                    }
                                />
                            </td>
                            <td>
                                <input
                                    className="his-input"
                                    aria-label="Ghi chú dịch vụ"
                                    disabled={disabled}
                                    value={row.ghichu}
                                    onChange={(event) =>
                                        onChange(row.dichvu_id, {
                                            ghichu: event.target.value,
                                        })
                                    }
                                />
                            </td>
                            <td>{showAmount(service?.gia)}</td>
                            <td>
                                {showAmount(
                                    service
                                        ? Number(service.gia) *
                                              Number(row.soluong)
                                        : null,
                                )}
                            </td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}
