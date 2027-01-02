import { examDateFormat } from '../exam-api';
import type { ServiceOrder } from '../exam-orders';

export function CompletedServices({ orders }: { orders: ServiceOrder[] }) {
    return (
        <table className="his-table service-order-table">
            <thead>
                <tr>
                    <th>Mã dịch vụ</th>
                    <th>Tên dịch vụ</th>
                    <th>Thời gian CĐ</th>
                    <th>Phòng thực hiện</th>
                </tr>
            </thead>
            <tbody>
                {!orders.length && (
                    <tr>
                        <td colSpan={4} className="his-table-empty">
                            Không có dữ liệu
                        </td>
                    </tr>
                )}
                {orders.flatMap((order) =>
                    order.rows.map((row) => (
                        <tr key={row.id}>
                            <td>{row.madichvu}</td>
                            <td className="service-order-name">
                                {row.tendichvu}
                            </td>
                            <td>
                                {examDateFormat.format(
                                    new Date(order.createdAt),
                                )}
                            </td>
                            <td>{row.phongthuchien}</td>
                        </tr>
                    )),
                )}
            </tbody>
        </table>
    );
}
