export function DiagnosisChips({
    items,
    onRemove,
}: {
    items: string[];
    onRemove?: (index: number) => void;
}) {
    return (
        <div
            className="icd-chips-box"
            style={onRemove ? undefined : { background: '#f5f5f5' }}
        >
            <div className="icd-chips-list">
                {items.map((item, index) => (
                    <span className="icd-chip" key={item}>
                        <span>{item}</span>
                        {onRemove && (
                            <button
                                type="button"
                                className="icd-chip__btn icd-chip__remove"
                                aria-label={`Xóa ${item}`}
                                onClick={() => onRemove(index)}
                            >
                                ×
                            </button>
                        )}
                    </span>
                ))}
            </div>
            <span className="icd-chips-count">{items.length} / 12</span>
        </div>
    );
}
