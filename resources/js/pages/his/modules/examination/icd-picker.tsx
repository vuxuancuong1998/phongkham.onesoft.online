import { useEffect, useId, useRef, useState } from 'react';
import { examRequest } from './exam-api';
import type { IcdEntry } from './exam-api';

export function IcdPicker({
    label,
    excluded,
    onSelect,
    value,
    placeholder,
    readOnly,
    onClear,
}: {
    label: string;
    excluded: number[];
    onSelect: (entry: IcdEntry) => void;
    value?: string;
    placeholder?: string;
    readOnly?: boolean;
    onClear?: () => void;
}) {
    const listId = useId();
    const controlled = value !== undefined;
    const [draft, setDraft] = useState<string | null>(null);
    const [open, setOpen] = useState(false);
    const [activeId, setActiveId] = useState<number>();
    const [result, setResult] = useState<{
        query: string;
        rows: IcdEntry[];
        error?: string;
    }>();
    const containerRef = useRef<HTMLDivElement>(null);

    const inputValue = controlled ? (draft ?? value) : (draft ?? '');
    const searchQuery = controlled ? (draft ?? '') : (draft ?? '');
    const term = searchQuery.trim();

    useEffect(() => {
        if (!open || !term || readOnly) return;
        const request = new AbortController();
        const timer = window.setTimeout(() => {
            examRequest<IcdEntry[]>(`icd?${new URLSearchParams({ q: term })}`, {
                signal: request.signal,
            })
                .then((rows) => {
                    if (!request.signal.aborted)
                        setResult({ query: term, rows });
                })
                .catch(() => {
                    if (!request.signal.aborted)
                        setResult({
                            query: term,
                            rows: [],
                            error: 'Không tải được danh mục ICD.',
                        });
                });
        }, 250);
        return () => {
            clearTimeout(timer);
            request.abort();
        };
    }, [open, term, readOnly]);

    useEffect(() => {
        if (!open) return;
        const handleOutside = (event: MouseEvent) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                setOpen(false);
                setActiveId(undefined);
                if (controlled) {
                    if (draft !== null && !draft.trim() && value && onClear)
                        onClear();
                    setDraft(null);
                }
            }
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, [open, controlled, draft, value, onClear]);

    const current = result?.query === term ? result : undefined;
    const choices =
        current?.rows.filter(({ id }) => !excluded.includes(id)) ?? [];
    const showDropdown = open && !readOnly && Boolean(term);
    const activeIndex = choices.findIndex(({ id }) => id === activeId);
    const activeOption =
        showDropdown && activeIndex >= 0 ? choices[activeIndex] : undefined;
    const optionId = (id: number) => `${listId}-${id}`;

    useEffect(() => {
        if (activeOption) {
            document
                .getElementById(`${listId}-${activeOption.id}`)
                ?.scrollIntoView({ block: 'nearest' });
        }
    }, [activeOption, listId]);

    function selectEntry(entry: IcdEntry) {
        onSelect(entry);
        setDraft(null);
        setResult(undefined);
        setActiveId(undefined);
        setOpen(false);
    }

    return (
        <div className="his-icd-picker" ref={containerRef}>
            <input
                type={controlled ? 'text' : 'search'}
                className="his-input"
                aria-label={label}
                role="combobox"
                aria-controls={showDropdown ? listId : undefined}
                aria-activedescendant={
                    activeOption ? optionId(activeOption.id) : undefined
                }
                aria-expanded={showDropdown}
                aria-autocomplete="list"
                placeholder={placeholder ?? 'Nhập mã hoặc tên ICD-10'}
                maxLength={100}
                readOnly={readOnly}
                value={inputValue}
                onFocus={() => {
                    if (!readOnly) setOpen(true);
                }}
                onChange={(event) => {
                    if (readOnly) return;
                    const next = event.target.value;
                    setDraft(next);
                    setActiveId(undefined);
                    setOpen(true);
                    if (controlled && !next.trim() && value && onClear) {
                        onClear();
                    }
                }}
                onKeyDown={(event) => {
                    if (readOnly || event.nativeEvent.isComposing) return;

                    if (event.key === 'Escape') {
                        event.preventDefault();
                        setOpen(false);
                        setActiveId(undefined);
                        setDraft(null);
                    } else if (
                        event.key === 'ArrowDown' ||
                        event.key === 'ArrowUp'
                    ) {
                        if (!term) return;
                        event.preventDefault();
                        setOpen(true);
                        if (!choices.length) return;

                        const index =
                            event.key === 'ArrowDown'
                                ? Math.min(activeIndex + 1, choices.length - 1)
                                : activeIndex < 0
                                  ? choices.length - 1
                                  : Math.max(activeIndex - 1, 0);
                        setActiveId(choices[index].id);
                    } else if (event.key === 'Enter') {
                        event.preventDefault();
                        if (activeOption) selectEntry(activeOption);
                        else if (showDropdown && choices.length === 1)
                            selectEntry(choices[0]);
                    }
                }}
            />
            {showDropdown && (
                <div className="his-icd-dropdown">
                    {choices.length ? (
                        <ul
                            id={listId}
                            className="his-icd-options"
                            role="listbox"
                            aria-label={label}
                        >
                            {choices.map((entry) => (
                                <li key={entry.id} role="presentation">
                                    <button
                                        type="button"
                                        id={optionId(entry.id)}
                                        role="option"
                                        aria-selected={
                                            activeOption?.id === entry.id
                                        }
                                        tabIndex={-1}
                                        onMouseDown={(event) =>
                                            event.preventDefault()
                                        }
                                        onClick={() => selectEntry(entry)}
                                    >
                                        <strong>{entry.code}</strong>
                                        <span>{entry.name}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <>
                            <ul
                                id={listId}
                                className="his-icd-options"
                                role="listbox"
                                aria-label={label}
                            />
                            <p className="his-icd-message" role="status">
                                {!current
                                    ? 'Đang tìm…'
                                    : (current.error ??
                                      'Không tìm thấy mã ICD-10 phù hợp.')}
                            </p>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
