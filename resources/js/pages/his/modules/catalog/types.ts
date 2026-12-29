export const catalogUrl = '/his/cau-hinh-danh-muc';

export type GroupRow = { id: number; manhom: string; tennhom: string };

export type ServiceRow = {
    id: number;
    madichvu: string;
    tendichvu: string;
    donvitinh: string;
    gia: string | number;
    nhom_id: number;
    tennhom: string;
    trangthai: boolean;
};

export type CatalogPage<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    prev_page_url: string | null;
    next_page_url: string | null;
    total: number;
};
