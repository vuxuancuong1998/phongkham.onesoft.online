import { useState } from 'react';

export type HisRecord = {
    id: string;
    cells: string[];
    details: [string, string][];
};

export function RecordBrowser({
    title,
    columns,
    records,
}: {
    title: string;
    columns: string[];
    records: HisRecord[];
}) {
    const [query, setQuery] = useState('');
    const [selectedId, setSelectedId] = useState<string>();
    const normalizedQuery = query.trim().toLocaleLowerCase('vi');
    const visible = records.filter((record) =>
        record.cells
            .join(' ')
            .toLocaleLowerCase('vi')
            .includes(normalizedQuery),
    );
    const selected =
        visible.find((record) => record.id === selectedId) ?? visible[0];

    return (
        <div className="his-record-grid">
            <section className="his-panel" aria-label={title}>
                <div className="his-panel-head">
                    <h2>{title}</h2>
                    <label className="his-field">
                        <span>Tìm trong danh sách mẫu</span>
                        <input
                            type="search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                        />
                    </label>
                </div>
                <div className="his-table-scroll">
                    <table>
                        <thead>
                            <tr>
                                {columns.map((column) => (
                                    <th key={column} scope="col">
                                        {column}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {visible.map((record) => (
                                <tr
                                    key={record.id}
                                    className={
                                        selected?.id === record.id
                                            ? 'his-selected'
                                            : undefined
                                    }
                                >
                                    <th scope="row">
                                        <button
                                            type="button"
                                            className="his-text-button"
                                            onClick={() =>
                                                setSelectedId(record.id)
                                            }
                                            aria-pressed={
                                                selected?.id === record.id
                                            }
                                        >
                                            {record.cells[0]}
                                        </button>
                                    </th>
                                    {record.cells
                                        .slice(1)
                                        .map((value, index) => (
                                            <td key={columns[index + 1]}>
                                                {value}
                                            </td>
                                        ))}
                                </tr>
                            ))}
                            {!visible.length && (
                                <tr>
                                    <td
                                        className="his-empty"
                                        colSpan={columns.length}
                                    >
                                        Không tìm thấy bản ghi mẫu.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
            <section
                className="his-panel"
                aria-label="Chi tiết bản ghi"
                aria-live="polite"
            >
                <h2>Chi tiết {selected?.id}</h2>
                {selected ? (
                    <dl className="his-detail-list">
                        {selected.details.map(([label, value]) => (
                            <div key={label}>
                                <dt>{label}</dt>
                                <dd>{value}</dd>
                            </div>
                        ))}
                    </dl>
                ) : (
                    <p className="his-empty">
                        Chọn một bản ghi để xem chi tiết.
                    </p>
                )}
            </section>
        </div>
    );
}
