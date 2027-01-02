export function PrescriptionFollowUp({
    date,
    days,
    disabled,
    onDate,
    onDays,
}: {
    date: string;
    days: string;
    disabled: boolean;
    onDate: (date: string) => void;
    onDays: (days: string) => void;
}) {
    return (
        <div className="kb-grid-3">
            <div className="kb-field">
                <label className="kb-field__label kb-field__label--sm">
                    Ngày hẹn khám
                </label>
                <input
                    className="his-input"
                    type="text"
                    placeholder="dd/mm/yyyy HH:mm:ss"
                    aria-label="Ngày hẹn khám"
                    value={date}
                    disabled={disabled}
                    onChange={(event) => onDate(event.target.value)}
                />
            </div>
            <div className="kb-field">
                <label className="kb-field__label kb-field__label--sm">
                    Số ngày hẹn khám
                </label>
                <input
                    className="his-input"
                    type="number"
                    min="0"
                    placeholder="Nhập số ngày"
                    aria-label="Số ngày hẹn khám"
                    value={days}
                    disabled={disabled}
                    onChange={(event) => onDays(event.target.value)}
                />
            </div>
            <div />
        </div>
    );
}
