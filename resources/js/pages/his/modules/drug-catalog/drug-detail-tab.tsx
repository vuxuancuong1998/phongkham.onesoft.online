import { useState } from 'react';
import type { FormEvent } from 'react';
import { DRUG_ROUTES, emptyDrugItem } from './types';
import type { DrugCatalogItem, DrugGroup } from './types';

type DrugDetailTabProps = {
    mode: 'create' | 'edit' | 'copy';
    item?: DrugCatalogItem;
    groups: DrugGroup[];
    autoCode: boolean;
    busy: boolean;
    onSave: (value: Omit<DrugCatalogItem, 'id'>, editId?: number) => void;
    onCancel: () => void;
};

export function DrugDetailTab({
    mode,
    item,
    groups,
    autoCode,
    busy,
    onSave,
    onCancel,
}: DrugDetailTabProps) {
    const [form, setForm] = useState<Omit<DrugCatalogItem, 'id'>>(() => {
        if (!item) return emptyDrugItem();
        const { id: _id, ...rest } = item;
        return mode === 'copy'
            ? {
                  ...rest,
                  maTvt: autoCode ? '' : `_COPY`,
                  tenTvt: `${rest.tenTvt} (Bản sao)`,
              }
            : rest;
    });

    const requiredCode = mode === 'edit' || !autoCode;
    const groupId = form.nhomId || groups[0]?.value || '';

    const heading =
        mode === 'create'
            ? 'THÊM MỚI THUỐC / VẬT TƯ'
            : mode === 'copy'
              ? 'SAO CHÉP THUỐC / VẬT TƯ'
              : `CHI TIẾT THUỐC / VẬT TƯ #${item?.id ?? ''}`;

    function update<K extends keyof Omit<DrugCatalogItem, 'id'>>(
        key: K,
        value: Omit<DrugCatalogItem, 'id'>[K],
    ) {
        setForm((current) => ({ ...current, [key]: value }));
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;
        onSave(
            {
                ...form,
                nhomId: groupId,
                maTvt: form.maTvt.trim(),
                tenTvt: form.tenTvt.trim(),
            },
            mode === 'edit' ? item?.id : undefined,
        );
    }

    return (
        <form className="dc-detail-card" onSubmit={handleSubmit}>
            <div className="dc-toolbar">
                <h2 className="dc-toolbar__title">{heading}</h2>
                <div className="dc-toolbar__actions">
                    <button type="button" className="dc-btn" onClick={onCancel}>
                        Quay lại danh sách
                    </button>
                    <button
                        type="submit"
                        className="dc-btn dc-btn--primary"
                        disabled={busy}
                    >
                        Lưu thông tin
                    </button>
                </div>
            </div>
            <div className="dc-detail-grid">
                <label className="dc-field">
                    <span>
                        Mã TVT <em className="dc-req">*</em>
                    </span>
                    <input
                        className="dc-input"
                        value={form.maTvt}
                        required={requiredCode}
                        maxLength={40}
                        onChange={(e) => update('maTvt', e.target.value)}
                    />
                </label>
                <label className="dc-field">
                    <span>
                        Tên TVT <em className="dc-req">*</em>
                    </span>
                    <input
                        className="dc-input"
                        value={form.tenTvt}
                        required
                        maxLength={255}
                        onChange={(e) => update('tenTvt', e.target.value)}
                    />
                </label>
                <label className="dc-field">
                    <span>Nhóm</span>
                    <select
                        className="dc-select"
                        value={groupId}
                        onChange={(e) => update('nhomId', e.target.value)}
                    >
                        {groups.map((g) => (
                            <option key={g.value} value={g.value}>
                                {g.name}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="dc-field">
                    <span>Trạng thái</span>
                    <select
                        className="dc-select"
                        value={form.trangThai}
                        onChange={(e) =>
                            update(
                                'trangThai',
                                e.target.value as DrugCatalogItem['trangThai'],
                            )
                        }
                    >
                        <option value="Đang hoạt động">Đang hoạt động</option>
                        <option value="Ngừng hoạt động">Ngừng hoạt động</option>
                    </select>
                </label>

                <label className="dc-field">
                    <span>Hoạt chất</span>
                    <input
                        className="dc-input"
                        value={form.hoatChat}
                        onChange={(e) => update('hoatChat', e.target.value)}
                    />
                </label>
                <label className="dc-field">
                    <span>Hàm lượng</span>
                    <input
                        className="dc-input"
                        value={form.hamLuong}
                        onChange={(e) => update('hamLuong', e.target.value)}
                    />
                </label>
                <label className="dc-field">
                    <span>Đơn vị</span>
                    <input
                        className="dc-input"
                        value={form.donVi}
                        onChange={(e) => update('donVi', e.target.value)}
                    />
                </label>
                <label className="dc-field">
                    <span>Đường dùng</span>
                    <select
                        className="dc-select"
                        value={form.duongDung}
                        onChange={(e) => update('duongDung', e.target.value)}
                    >
                        {!DRUG_ROUTES.some((r) => r === form.duongDung) && (
                            <option value={form.duongDung}>
                                {form.duongDung}
                            </option>
                        )}
                        {DRUG_ROUTES.map((r) => (
                            <option key={r} value={r}>
                                {r}
                            </option>
                        ))}
                    </select>
                </label>

                <label className="dc-field">
                    <span>Giá DV</span>
                    <input
                        className="dc-input"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.giaDv ?? ''}
                        onChange={(e) =>
                            update(
                                'giaDv',
                                e.target.value === ''
                                    ? null
                                    : Number(e.target.value),
                            )
                        }
                    />
                </label>
                <label className="dc-field">
                    <span>Giá BH</span>
                    <input
                        className="dc-input"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.giaBh ?? ''}
                        onChange={(e) =>
                            update(
                                'giaBh',
                                e.target.value === ''
                                    ? null
                                    : Number(e.target.value),
                            )
                        }
                    />
                </label>
                <label className="dc-field">
                    <span>Giá nhập</span>
                    <input
                        className="dc-input"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.giaNhap ?? ''}
                        onChange={(e) =>
                            update(
                                'giaNhap',
                                e.target.value === ''
                                    ? null
                                    : Number(e.target.value),
                            )
                        }
                    />
                </label>
                <label className="dc-field">
                    <span>Giá bán</span>
                    <input
                        className="dc-input"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.giaBan ?? ''}
                        onChange={(e) =>
                            update(
                                'giaBan',
                                e.target.value === ''
                                    ? null
                                    : Number(e.target.value),
                            )
                        }
                    />
                </label>
                <label className="dc-field">
                    <span>Giá nhân dân</span>
                    <input
                        className="dc-input"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.giaNhanDan ?? ''}
                        onChange={(e) =>
                            update(
                                'giaNhanDan',
                                e.target.value === ''
                                    ? null
                                    : Number(e.target.value),
                            )
                        }
                    />
                </label>
                <label className="dc-field">
                    <span>Giá nước ngoài</span>
                    <input
                        className="dc-input"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.giaNuocNgoai ?? ''}
                        onChange={(e) =>
                            update(
                                'giaNuocNgoai',
                                e.target.value === ''
                                    ? null
                                    : Number(e.target.value),
                            )
                        }
                    />
                </label>
                <label className="dc-field">
                    <span>Nhóm thầu</span>
                    <input
                        className="dc-input"
                        value={form.nhomThau}
                        onChange={(e) => update('nhomThau', e.target.value)}
                    />
                </label>
                <label className="dc-field">
                    <span>Gói thầu</span>
                    <input
                        className="dc-input"
                        value={form.goiThau}
                        onChange={(e) => update('goiThau', e.target.value)}
                    />
                </label>

                <label className="dc-field">
                    <span>QĐ thầu</span>
                    <input
                        className="dc-input"
                        value={form.qdThau}
                        onChange={(e) => update('qdThau', e.target.value)}
                    />
                </label>
                <label className="dc-field">
                    <span>Ngày QĐ</span>
                    <input
                        className="dc-input"
                        placeholder="dd/mm/yyyy"
                        value={form.ngayQd}
                        onChange={(e) => update('ngayQd', e.target.value)}
                    />
                </label>
                <label className="dc-field">
                    <span>Hãng sản xuất</span>
                    <input
                        className="dc-input"
                        value={form.hangSanXuat}
                        onChange={(e) => update('hangSanXuat', e.target.value)}
                    />
                </label>
                <label className="dc-field">
                    <span>Số đăng ký (SĐK)</span>
                    <input
                        className="dc-input"
                        value={form.sdk}
                        onChange={(e) => update('sdk', e.target.value)}
                    />
                </label>
            </div>
        </form>
    );
}
