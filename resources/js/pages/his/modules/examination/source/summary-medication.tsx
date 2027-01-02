import { Fragment, useId, useState } from 'react';
import { examDateFormat } from '../exam-api';
import { orderPrintUrl, showAmount } from '../exam-orders';
import type { DrugOrder } from '../exam-orders';
import {
    PrescriptionDetailRow,
    PrescriptionTableHeader,
} from './prescription-row';

export function SummaryMedication({
    orders,
    visitId,
    onEdit,
}: {
    orders: DrugOrder[];
    visitId?: number;
    onEdit?: (order: DrugOrder) => void;
}) {
    const [expanded, setExpanded] = useState<number | null>(null);
    const detailId = useId();
    const [filters, setFilters] = useState<Record<number, string>>({});
    const rows = orders
        .map((order) => {
            const total = order.rows.reduce(
                (sum, row) => sum + Number(row.thanhtien ?? 0),
                0,
            );
            const incomplete = order.rows.some((row) => row.thanhtien == null);
            return {
                order,
                cells: [
                    order.code,
                    'Kho cơ sở',
                    examDateFormat.format(new Date(order.createdAt)),
                    showAmount(total) + (incomplete ? ' (tạm tính)' : ''),
                ],
            };
        })
        .filter(({ cells }) =>
            Object.entries(filters).every(([index, term]) =>
                cells[Number(index)]
                    .toLocaleLowerCase('vi')
                    .includes(term.trim().toLocaleLowerCase('vi')),
            ),
        );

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
                                <th>Kho</th>
                                <th>Ngày chỉ định</th>
                                <th>Tổng tiền</th>
                                <th>Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr className="filter-row">
                                <td />
                                <td />
                                {[
                                    'Số phiếu',
                                    'Kho',
                                    'Ngày chỉ định',
                                    'Tổng tiền',
                                ].map((label, index) => (
                                    <td key={label}>
                                        <input
                                            className="table-filter-input"
                                            placeholder="Nhập"
                                            aria-label={label}
                                            value={filters[index] ?? ''}
                                            onChange={(event) =>
                                                setFilters((current) => ({
                                                    ...current,
                                                    [index]: event.target.value,
                                                }))
                                            }
                                        />
                                    </td>
                                ))}
                                <td />
                            </tr>
                            {rows.map(({ order, cells }, index) => {
                                const isExpanded = expanded === order.id;
                                const panelId = `${detailId}-${order.id}`;
                                return (
                                    <Fragment key={order.id}>
                                        <tr
                                            onDoubleClick={
                                                onEdit
                                                    ? () => onEdit(order)
                                                    : undefined
                                            }
                                        >
                                            <td>{index + 1}</td>
                                            <td>Đã kê</td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="his-btn his-btn--sm"
                                                    aria-expanded={isExpanded}
                                                    aria-controls={panelId}
                                                    onDoubleClick={(event) =>
                                                        event.stopPropagation()
                                                    }
                                                    onClick={(event) => {
                                                        if (event.detail > 1)
                                                            return;
                                                        setExpanded((current) =>
                                                            current === order.id
                                                                ? null
                                                                : order.id,
                                                        );
                                                    }}
                                                >
                                                    {isExpanded ? '▾' : '▸'}{' '}
                                                    {order.code}
                                                </button>
                                            </td>
                                            {cells
                                                .slice(1)
                                                .map((value, column) => (
                                                    <td key={column}>
                                                        {value}
                                                    </td>
                                                ))}
                                            <td>
                                                {onEdit && (
                                                    <button
                                                        type="button"
                                                        className="his-btn his-btn--sm"
                                                        aria-label={`Sửa phiếu ${order.code}`}
                                                        onDoubleClick={(
                                                            event,
                                                        ) =>
                                                            event.stopPropagation()
                                                        }
                                                        onClick={() =>
                                                            onEdit(order)
                                                        }
                                                    >
                                                        Sửa
                                                    </button>
                                                )}
                                                {visitId && (
                                                    <a
                                                        className="his-btn his-btn--sm"
                                                        href={orderPrintUrl(
                                                            visitId,
                                                            order.type,
                                                            order.id,
                                                        )}
                                                        target="_blank"
                                                        rel="noopener"
                                                        onDoubleClick={(
                                                            event,
                                                        ) =>
                                                            event.stopPropagation()
                                                        }
                                                    >
                                                        In phiếu
                                                    </a>
                                                )}
                                            </td>
                                        </tr>
                                        <tr id={panelId} hidden={!isExpanded}>
                                            <td colSpan={7}>
                                                {isExpanded && (
                                                    <>
                                                        <div
                                                            className="his-table-scroll"
                                                            role="region"
                                                            aria-label={`Thuốc trong phiếu ${order.code}`}
                                                            tabIndex={0}
                                                        >
                                                            <table
                                                                className="his-table"
                                                                style={{
                                                                    minWidth:
                                                                        '1600px',
                                                                }}
                                                            >
                                                                <PrescriptionTableHeader
                                                                    showRemove={
                                                                        false
                                                                    }
                                                                />
                                                                <tbody>
                                                                    {order.rows.map(
                                                                        (
                                                                            row,
                                                                            position,
                                                                        ) => (
                                                                            <PrescriptionDetailRow
                                                                                key={
                                                                                    row.id
                                                                                }
                                                                                row={
                                                                                    row
                                                                                }
                                                                                position={
                                                                                    position
                                                                                }
                                                                            />
                                                                        ),
                                                                    )}
                                                                    {!order.rows
                                                                        .length && (
                                                                        <tr>
                                                                            <td
                                                                                colSpan={
                                                                                    17
                                                                                }
                                                                                className="his-table-empty"
                                                                            >
                                                                                Phiếu
                                                                                chưa
                                                                                có
                                                                                thuốc.
                                                                            </td>
                                                                        </tr>
                                                                    )}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                        {order.loidan && (
                                                            <p className="mt-2 whitespace-pre-wrap">
                                                                <strong>
                                                                    Lời dặn:
                                                                </strong>{' '}
                                                                {order.loidan}
                                                            </p>
                                                        )}
                                                        {order.thoigianhen && (
                                                            <p>
                                                                <strong>
                                                                    Thời gian
                                                                    hẹn:
                                                                </strong>{' '}
                                                                {
                                                                    order.thoigianhen
                                                                }
                                                            </p>
                                                        )}
                                                    </>
                                                )}
                                            </td>
                                        </tr>
                                    </Fragment>
                                );
                            })}
                            {!rows.length && (
                                <tr>
                                    <td colSpan={7} className="his-table-empty">
                                        Không có dữ liệu
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            <div className="table-footer-bar">
                <span>{rows.length} mục</span>
            </div>
        </>
    );
}
