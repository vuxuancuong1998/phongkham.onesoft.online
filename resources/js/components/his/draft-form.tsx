import { useState } from 'react';
import type { FormEvent } from 'react';

export type DraftField = {
    name: string;
    label: string;
    type?: 'text' | 'date' | 'number' | 'textarea' | 'file';
    required?: boolean;
    options?: string[];
    min?: number;
    accept?: string;
};

export function DraftForm({
    title,
    fields,
    action = 'Xem lại bản nháp',
}: {
    title: string;
    fields: DraftField[];
    action?: string;
}) {
    const [preview, setPreview] = useState<[string, string][]>([]);

    function review(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setPreview(
            fields.flatMap(({ name, label }) => {
                const value = data.get(name);
                const text = value instanceof File ? value.name : value?.trim();
                return text ? [[label, text]] : [];
            }),
        );
    }

    return (
        <section className="his-panel">
            <h2>{title}</h2>
            <p className="his-help">
                Chỉ nhập dữ liệu mẫu. Biểu mẫu chưa gửi dữ liệu về máy chủ.
            </p>
            <form
                onSubmit={review}
                onChange={() => setPreview([])}
                onReset={() => setPreview([])}
            >
                <div className="his-form-grid">
                    {fields.map(
                        ({
                            name,
                            label,
                            type,
                            required,
                            options,
                            min,
                            accept,
                        }) => (
                            <label
                                key={name}
                                className={
                                    type === 'textarea'
                                        ? 'his-field his-field-wide'
                                        : 'his-field'
                                }
                            >
                                <span>
                                    {label}
                                    {required && (
                                        <span aria-hidden="true"> *</span>
                                    )}
                                </span>
                                {options ? (
                                    <select name={name} required={required}>
                                        <option value="">
                                            Chọn {label.toLocaleLowerCase('vi')}
                                        </option>
                                        {options.map((option) => (
                                            <option key={option}>
                                                {option}
                                            </option>
                                        ))}
                                    </select>
                                ) : type === 'textarea' ? (
                                    <textarea
                                        name={name}
                                        rows={3}
                                        required={required}
                                    />
                                ) : (
                                    <input
                                        name={name}
                                        type={type ?? 'text'}
                                        required={required}
                                        min={min}
                                        accept={accept}
                                    />
                                )}
                            </label>
                        ),
                    )}
                </div>
                <div className="his-form-actions">
                    <button type="submit" className="his-primary">
                        {action}
                    </button>
                    <button type="reset" className="his-secondary">
                        Xóa nội dung
                    </button>
                </div>
            </form>
            <div aria-live="polite">
                {preview.length > 0 && (
                    <dl className="his-detail-list his-preview">
                        {preview.map(([label, text]) => (
                            <div key={label}>
                                <dt>{label}</dt>
                                <dd>{text}</dd>
                            </div>
                        ))}
                    </dl>
                )}
            </div>
        </section>
    );
}
