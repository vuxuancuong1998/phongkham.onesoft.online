import { Form, usePage } from '@inertiajs/react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { hisClinicHeaders } from '@/lib/his-request';
import { CatalogPager } from './catalog-pager';
import { catalogUrl } from './types';
import type { CatalogPage, GroupRow } from './types';

export function GroupCatalog({ page }: { page: CatalogPage<GroupRow> }) {
    const { adminClinic } = usePage<{ adminClinic?: { id: number } | null }>()
        .props;
    const [editing, setEditing] = useState<GroupRow | null | undefined>(
        undefined,
    );
    const title = editing ? 'Sửa nhóm dịch vụ' : 'Thêm nhóm dịch vụ';

    return (
        <section className="his-panel" aria-label="Nhóm dịch vụ">
            <div className="his-panel-head">
                <h2>Nhóm dịch vụ</h2>
                <Button
                    className="his-primary"
                    onClick={() => setEditing(null)}
                >
                    Thêm nhóm
                </Button>
            </div>
            <div className="his-table-scroll">
                <table>
                    <thead>
                        <tr>
                            <th scope="col">Mã nhóm</th>
                            <th scope="col">Tên nhóm</th>
                            <th scope="col">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        {page.data.map((row) => (
                            <tr key={row.id}>
                                <td>{row.manhom}</td>
                                <td>{row.tennhom}</td>
                                <td>
                                    <button
                                        type="button"
                                        className="his-text-button"
                                        aria-label={`Sửa nhóm ${row.manhom}`}
                                        onClick={() => setEditing(row)}
                                    >
                                        Sửa
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {!page.data.length && (
                            <tr>
                                <td colSpan={3} className="his-empty">
                                    Chưa có nhóm dịch vụ.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            <CatalogPager page={page} />
            <Dialog
                open={editing !== undefined}
                onOpenChange={(open) => {
                    if (!open) setEditing(undefined);
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{title}</DialogTitle>
                        <DialogDescription>
                            Mã nhóm phải duy nhất trong cơ sở y tế.
                        </DialogDescription>
                    </DialogHeader>
                    <Form
                        key={editing?.id ?? 'new'}
                        action={`${catalogUrl}/nhom${editing ? `/${editing.id}` : ''}`}
                        method={editing ? 'patch' : 'post'}
                        headers={hisClinicHeaders(adminClinic?.id)}
                        onSuccess={() => setEditing(undefined)}
                        className="grid gap-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <label className="grid gap-1 text-sm">
                                    Mã nhóm
                                    <Input
                                        name="manhom"
                                        defaultValue={editing?.manhom}
                                        maxLength={30}
                                        required
                                    />
                                    <InputError message={errors.manhom} />
                                </label>
                                <label className="grid gap-1 text-sm">
                                    Tên nhóm
                                    <Input
                                        name="tennhom"
                                        defaultValue={editing?.tennhom}
                                        maxLength={150}
                                        required
                                    />
                                    <InputError message={errors.tennhom} />
                                </label>
                                <DialogFooter>
                                    <Button
                                        variant="outline"
                                        type="button"
                                        disabled={processing}
                                        onClick={() => setEditing(undefined)}
                                    >
                                        Hủy
                                    </Button>
                                    <Button
                                        type="submit"
                                        disabled={processing}
                                        aria-busy={processing}
                                    >
                                        {processing && (
                                            <Spinner aria-hidden="true" />
                                        )}
                                        {processing ? 'Đang lưu…' : 'Lưu nhóm'}
                                    </Button>
                                </DialogFooter>
                            </>
                        )}
                    </Form>
                </DialogContent>
            </Dialog>
        </section>
    );
}
