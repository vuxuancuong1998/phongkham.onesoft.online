import { Form, Head, Link } from '@inertiajs/react';
import { useId } from 'react';
import { AdminLayout, adminSections, EnterClinic } from './layout';
import type { AdminSection } from './layout';

type Clinic = { id: number; tencsyt: string | null };
type RecordRow = {
    id: number;
    name?: string;
    email?: string | null;
    email_verified_at?: string | null;
    locked_at?: string | null;
    is_admin?: boolean;
    tencsyt?: string | null;
    diachi?: string | null;
    accounts_count?: number;
    patients_count?: number;
    code?: string;
    tenbenhnhan?: string;
    ngaysinh?: string | null;
    gender?: string | null;
};

type Props = {
    section: AdminSection;
    filters: { q: string; clinic: number | null };
    clinics: Clinic[];
    records: {
        data: RecordRow[];
        total: number;
        current_page: number;
        last_page: number;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
};

const columns: Record<AdminSection, string[]> = {
    accounts: ['Họ và tên', 'Email', 'Phòng khám', 'Trạng thái', 'Thao tác'],
    clinics: ['Phòng khám', 'Địa chỉ', 'Tài khoản', 'Bệnh nhân', 'Thao tác'],
    patients: ['Mã BN', 'Họ và tên', 'Ngày sinh', 'Giới tính', 'Phòng khám'],
};

export default function AdminIndex({
    section,
    filters,
    clinics,
    records,
}: Props) {
    const filterId = useId();
    const title = adminSections[section].title;
    const url = '/admin/' + section;

    return (
        <AdminLayout section={section}>
            <Head title={'Quản trị · ' + title} />
            <section
                className="his-admin-panel"
                aria-labelledby="admin-list-title"
            >
                <div className="his-admin-panel-header">
                    <div>
                        <h2 id="admin-list-title">
                            Danh sách {title.toLowerCase()}
                        </h2>
                        <p>
                            {records.total.toLocaleString('vi-VN')}{' '}
                            {title.toLowerCase()}
                        </p>
                    </div>
                    <Form
                        key={section + filters.q + filters.clinic}
                        action={url}
                        method="get"
                        className="his-admin-filters"
                    >
                        {({ processing, errors }) => (
                            <>
                                <label htmlFor={filterId + '-q'}>
                                    Tìm kiếm
                                    <input
                                        id={filterId + '-q'}
                                        type="search"
                                        className="his-input"
                                        name="q"
                                        maxLength={120}
                                        defaultValue={filters.q}
                                        placeholder={
                                            section === 'accounts'
                                                ? 'Tên, email hoặc số điện thoại'
                                                : section === 'clinics'
                                                  ? 'Tên hoặc địa chỉ phòng khám'
                                                  : 'Tên hoặc mã bệnh nhân'
                                        }
                                    />
                                    {errors.q && (
                                        <span role="alert">{errors.q}</span>
                                    )}
                                </label>
                                {section !== 'clinics' && (
                                    <label htmlFor={filterId + '-clinic'}>
                                        Phòng khám
                                        <select
                                            id={filterId + '-clinic'}
                                            name="clinic"
                                            className="his-select"
                                            defaultValue={filters.clinic ?? ''}
                                        >
                                            <option value="">
                                                Tất cả phòng khám
                                            </option>
                                            {clinics.map((clinic) => (
                                                <option
                                                    key={clinic.id}
                                                    value={clinic.id}
                                                >
                                                    {clinic.tencsyt ||
                                                        'Phòng khám #' +
                                                            clinic.id}
                                                </option>
                                            ))}
                                        </select>
                                        {errors.clinic && (
                                            <span role="alert">
                                                {errors.clinic}
                                            </span>
                                        )}
                                    </label>
                                )}
                                <button
                                    type="submit"
                                    className="his-btn his-btn--primary"
                                    disabled={processing}
                                >
                                    {processing ? 'Đang lọc…' : 'Lọc'}
                                </button>
                                {(filters.q || filters.clinic) && (
                                    <Link href={url} className="his-btn">
                                        Xóa lọc
                                    </Link>
                                )}
                            </>
                        )}
                    </Form>
                </div>
                <div
                    className="his-admin-scroll"
                    role="region"
                    aria-label={'Bảng ' + title.toLowerCase()}
                    tabIndex={0}
                >
                    <table>
                        <thead>
                            <tr>
                                {columns[section].map((column) => (
                                    <th key={column} scope="col">
                                        {column}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {records.data.length === 0 && (
                                <tr>
                                    <td colSpan={5}>
                                        Không có dữ liệu phù hợp.
                                    </td>
                                </tr>
                            )}
                            {records.data.map((row) => (
                                <tr key={row.id}>
                                    {section === 'accounts' ? (
                                        <>
                                            <td>
                                                <strong>{row.name}</strong>
                                                {row.is_admin ? (
                                                    <small>Quản trị viên</small>
                                                ) : null}
                                            </td>
                                            <td>{row.email}</td>
                                            <td>{row.tencsyt || '—'}</td>
                                            <td>
                                                <span
                                                    className="his-admin-status"
                                                    data-locked={Boolean(
                                                        row.locked_at,
                                                    )}
                                                >
                                                    {row.locked_at
                                                        ? 'Đã khóa'
                                                        : row.email_verified_at
                                                          ? 'Hoạt động'
                                                          : 'Chưa xác minh'}
                                                </span>
                                            </td>
                                            <td>
                                                <Link
                                                    href={url + '/' + row.id}
                                                    className="his-btn"
                                                >
                                                    Chi tiết
                                                </Link>
                                            </td>
                                        </>
                                    ) : section === 'clinics' ? (
                                        <>
                                            <td>
                                                <strong>
                                                    {row.tencsyt ||
                                                        'Phòng khám #' + row.id}
                                                </strong>
                                            </td>
                                            <td>{row.diachi || '—'}</td>
                                            <td>{row.accounts_count}</td>
                                            <td>{row.patients_count}</td>
                                            <td>
                                                <div className="his-admin-actions">
                                                    <Link
                                                        href={
                                                            url + '/' + row.id
                                                        }
                                                        className="his-btn"
                                                    >
                                                        Chi tiết
                                                    </Link>
                                                    <EnterClinic id={row.id} />
                                                </div>
                                            </td>
                                        </>
                                    ) : (
                                        <>
                                            <td>{row.code}</td>
                                            <td>
                                                <strong>
                                                    {row.tenbenhnhan}
                                                </strong>
                                            </td>
                                            <td>
                                                {row.ngaysinh
                                                    ?.slice(0, 10)
                                                    .split('-')
                                                    .reverse()
                                                    .join('/') || '—'}
                                            </td>
                                            <td>{row.gender || '—'}</td>
                                            <td>{row.tencsyt || '—'}</td>
                                        </>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {records.last_page > 1 && (
                    <nav
                        className="his-admin-pagination"
                        aria-label="Phân trang"
                    >
                        {records.prev_page_url && (
                            <Link
                                href={records.prev_page_url}
                                className="his-btn"
                            >
                                Trang trước
                            </Link>
                        )}
                        <span>
                            Trang {records.current_page} / {records.last_page}
                        </span>
                        {records.next_page_url && (
                            <Link
                                href={records.next_page_url}
                                className="his-btn"
                            >
                                Trang sau
                            </Link>
                        )}
                    </nav>
                )}
            </section>
        </AdminLayout>
    );
}
