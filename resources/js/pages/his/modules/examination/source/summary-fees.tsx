import { examDateFormat } from '../exam-api';
import type { ExamVisit } from '../exam-api';
import { orderPrintUrl, showAmount } from '../exam-orders';
import type { ServiceOrder } from '../exam-orders';

export function SummaryFees({
    orders,
    visit,
    doctor,
    onEdit,
}: {
    orders: ServiceOrder[];
    visit?: ExamVisit;
    doctor?: string | null;
    onEdit?: (order: ServiceOrder) => void;
}) {
    const rows = orders.flatMap((order) =>
        order.rows.map((row) => ({ order, row })),
    );
    const fee = visit?.examFee;

    return (
        <>
            <div className="kb-panel-body">
                <div className="his-table-scroll">
                    <table className="his-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Tr.thái</th>
                                <th>Số phiếu</th>
                                <th>Dịch vụ</th>
                                <th>SL</th>
                                <th>Thành tiền</th>
                                <th>Người tạo</th>
                                <th>Ngày tạo</th>
                                <th>Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visit && fee && (
                                <tr>
                                    <td>1</td>
                                    <td>{visit.statusName}</td>
                                    <td>{visit.medicalRecordCode}</td>
                                    <td>{fee.tendichvu}</td>
                                    <td>1</td>
                                    <td>{showAmount(fee.gia)}</td>
                                    <td>{doctor}</td>
                                    <td>
                                        {examDateFormat.format(
                                            new Date(visit.startedAt),
                                        )}
                                    </td>
                                    <td />
                                </tr>
                            )}
                            {rows.map(({ order, row }, index) => (
                                <tr
                                    key={row.id}
                                    onDoubleClick={
                                        onEdit ? () => onEdit(order) : undefined
                                    }
                                >
                                    <td>{index + 1 + (fee ? 1 : 0)}</td>
                                    <td>Đã chỉ định</td>
                                    <td>{order.code}</td>
                                    <td>
                                        {row.madichvu} — {row.tendichvu}
                                    </td>
                                    <td>{row.soluong}</td>
                                    <td>{showAmount(row.thanhtien)}</td>
                                    <td>{order.creator}</td>
                                    <td>
                                        {examDateFormat.format(
                                            new Date(order.createdAt),
                                        )}
                                    </td>
                                    <td>
                                        {onEdit && (
                                            <button
                                                type="button"
                                                className="his-btn his-btn--sm"
                                                aria-label={`Sửa phiếu ${order.code}`}
                                                onDoubleClick={(event) =>
                                                    event.stopPropagation()
                                                }
                                                onClick={() => onEdit(order)}
                                            >
                                                Sửa
                                            </button>
                                        )}
                                        {visit && (
                                            <a
                                                className="his-btn his-btn--sm"
                                                href={orderPrintUrl(
                                                    visit.id,
                                                    order.type,
                                                    order.id,
                                                )}
                                                target="_blank"
                                                rel="noopener"
                                                onDoubleClick={(event) =>
                                                    event.stopPropagation()
                                                }
                                            >
                                                In phiếu
                                            </a>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {!rows.length && !fee && (
                                <tr>
                                    <td colSpan={9} className="his-table-empty">
                                        Không có dữ liệu
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            <div className="table-footer-bar">
                <span>{rows.length + (fee ? 1 : 0)} mục</span>
            </div>
        </>
    );
}
