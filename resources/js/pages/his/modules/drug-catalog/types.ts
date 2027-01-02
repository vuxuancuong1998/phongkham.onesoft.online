export type DrugCatalogItem = {
    id: number;
    maTvt: string;
    tenTvt: string;
    nhom: string;
    nhomId: string;
    barcode: string;
    hoatChat: string;
    hamLuong: string;
    donVi: string;
    duongDung: string;
    giaDv: number | null;
    giaBh: number | null;
    giaNhap: number | null;
    giaBan: number | null;
    giaNhanDan: number | null;
    nhomThau: string;
    giaNuocNgoai: number | null;
    trangThai: 'Đang hoạt động' | 'Ngừng hoạt động';
    goiThau: string;
    qdThau: string;
    ngayQd: string;
    hangSanXuat: string;
    sdk: string;
};

export type DrugLogEntry = {
    id: number;
    thoiGian: string;
    nguoiThucHien: string;
    hanhDong: string;
    maTvt: string;
    chiTiet: string;
};

export type DrugGroup = { value: string; name: string };

export const DRUG_ROUTES = [
    'Uống',
    'Tiêm',
    'Tiêm truyền',
    'Dùng ngoài',
    'Khác',
] as const;

export const emptyDrugItem = (): Omit<DrugCatalogItem, 'id'> => ({
    maTvt: '',
    tenTvt: '',
    nhom: '',
    nhomId: '',
    barcode: '',
    hoatChat: '',
    hamLuong: '',
    donVi: 'Viên',
    duongDung: 'Uống',
    giaDv: null,
    giaBh: null,
    giaNhap: null,
    giaBan: null,
    giaNhanDan: null,
    nhomThau: 'N4',
    giaNuocNgoai: null,
    trangThai: 'Đang hoạt động',
    goiThau: 'G1',
    qdThau: '',
    ngayQd: '',
    hangSanXuat: '',
    sdk: '',
});

export const moneyFormat = new Intl.NumberFormat('vi-VN', {
    maximumFractionDigits: 2,
});

export function formatPrice(value: number | null): string {
    return value === null ? '—' : `${moneyFormat.format(value)}đ`;
}

export const quantityFormat = new Intl.NumberFormat('vi-VN', {
    maximumFractionDigits: 3,
});
export function parseStockQuantity(input: string): number | null {
    const value = input.trim().replace(',', '.');
    if (!/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(value)) return null;
    const quantity = Number(value);
    return quantity >= 0.001 && quantity <= 999999999999.999 ? quantity : null;
}
