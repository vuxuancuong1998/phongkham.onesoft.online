export const sections = {
    overview: {
        title: 'Tổng quan phòng khám',
        description:
            'Mở phân hệ để tiếp nhận lượt khám, kê đơn hoặc tra cứu kho thuốc.',
        columns: [],
    },
    'kham-benh': {
        title: 'Khám bệnh',
        description:
            'Hàng chờ ngoại trú, thông tin lượt khám và kết quả lâm sàng.',
        columns: [
            'Mã lượt',
            'Hồ sơ bệnh nhân',
            'Bác sĩ',
            'Tiếp nhận',
            'Trạng thái',
        ],
    },
    'ke-don': {
        title: 'Kê đơn',
        description: 'Đơn thuốc theo lượt khám và trạng thái cấp thuốc.',
        columns: ['Mã đơn', 'Mã lượt', 'Người kê', 'Ngày kê', 'Trạng thái'],
    },
    'ton-kho': {
        title: 'Tra cứu tồn kho',
        description:
            'Theo dõi thuốc theo kho, số lô, hạn dùng và lượng tồn khả dụng.',
        columns: ['Thuốc', 'Kho', 'Số lô', 'Hạn dùng', 'Số lượng', 'Đơn vị'],
    },
    'nhap-kho': {
        title: 'Nhập thuốc vào kho',
        description: 'Danh sách phiếu nhận thuốc và chứng từ từ nhà cung cấp.',
        columns: [
            'Số phiếu',
            'Nhà cung cấp',
            'Kho nhận',
            'Ngày nhập',
            'Trạng thái',
        ],
    },
    'don-ban-hang': {
        title: 'Đơn bán hàng',
        description: 'Danh sách phiếu bán và phiếu chờ cấp tại nhà thuốc.',
        columns: [
            'Số phiếu',
            'Ngày lập',
            'Người lập',
            'Tổng tiền',
            'Trạng thái',
        ],
    },
    'import-ton-kho': {
        title: 'Nhập tồn từ tệp',
        description: 'Theo dõi lịch sử đối soát và nhập số lượng tồn kho.',
        columns: ['Tệp', 'Kho', 'Người nhập', 'Ngày nhập', 'Trạng thái'],
    },
    'danh-muc-thuoc': {
        title: 'Danh mục thuốc',
        description:
            'Tra cứu hồ sơ thuốc theo số giấy phép lưu hành và hoạt chất.',
        columns: ['Tên thuốc', 'Số GPLH', 'Hoạt chất', 'Hàm lượng', 'Nguồn'],
    },
    'cau-hinh-danh-muc': {
        title: 'Cấu hình danh mục',
        description:
            'Quản lý nhóm, giá và trạng thái sử dụng của dịch vụ tại cơ sở y tế.',
        columns: [],
    },
    'danh-muc-dich-vu': {
        title: 'Danh mục dịch vụ',
        description: 'Tra cứu và quản lý danh mục dịch vụ y tế.',
        columns: ['Tên dịch vụ', 'Nhóm', 'Giá', 'Trạng thái'],
    },
    'cau-hinh-tham-so': {
        title: 'Cấu hình tham số',
        description: 'Thiết lập và quản lý các tham số vận hành hệ thống HIS.',
        columns: ['Mã cấu hình', 'Giá trị TL', 'Tên cấu hình'],
    },
    'lien-thong-don-thuoc': {
        title: 'Liên thông đơn thuốc quốc gia',
        description:
            'Hoàn tất đơn, theo dõi kết quả gửi và đối soát với Cổng Đơn thuốc Quốc gia.',
        columns: [],
    },
    'thanh-toan': {
        title: 'Thanh toán',
        description:
            'Thu viện phí, quyết toán BHYT và phát hành hóa đơn điện tử.',
        columns: ['Tên dịch vụ', 'SL', 'Giá tiền', 'BHYT trả', 'BN trả'],
    },
};

export type HisSection = keyof typeof sections;
export type HisModule = Exclude<HisSection, 'overview'>;

type MenuItem =
    | { type: 'link'; section: HisSection; title?: string }
    | { type: 'submenu'; title: string; children: [HisModule, ...HisModule[]] };

export const menuItems: MenuItem[] = [
    { type: 'link', section: 'overview', title: 'Tổng quan' },
    { type: 'link', section: 'kham-benh', title: 'Khám bệnh' },
    {
        type: 'submenu',
        title: 'Danh mục dược',
        children: ['ton-kho', 'nhap-kho', 'danh-muc-thuoc'],
    },
    {
        type: 'submenu',
        title: 'Danh mục',
        children: [
            'cau-hinh-danh-muc',
            'danh-muc-dich-vu',
            'lien-thong-don-thuoc',
            'cau-hinh-tham-so',
        ],
    },
    { type: 'link', section: 'don-ban-hang', title: 'Bán hàng' },
    // { type: 'submenu', title: 'Cấu hình', children: ['cau-hinh-danh-muc'] },
];

export function sectionUrl(section: HisSection) {
    return section === 'overview' ? '/dashboard' : `/his/${section}`;
}
