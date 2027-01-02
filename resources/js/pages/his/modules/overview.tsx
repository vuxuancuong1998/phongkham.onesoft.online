import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    ArrowUpRight,
    BookOpen,
    Boxes,
    CircleDollarSign,
    ClipboardList,
    FileUp,
    ListChecks,
    PackagePlus,
    Pill,
    Settings2,
    ShoppingBag,
    Stethoscope,
} from 'lucide-react';
import { sectionUrl } from '../sections';
import type { HisModule } from '../sections';
import '../../../../css/his-overview.css';

const features = [
    {
        section: 'kham-benh',
        tab: 'kham-lamsan',
        title: 'Khám bệnh',
        detail: 'Tạo lượt khám, ghi nhận khám lâm sàng và tra cứu lịch sử.',
        icon: Stethoscope,
    },
    {
        section: 'kham-benh',
        tab: 'chidinh-thuoc-vt',
        title: 'Chỉ định và kê đơn',
        detail: 'Chỉ định dịch vụ, kê thuốc, xem tổng hợp và in phiếu.',
        icon: ClipboardList,
    },
    {
        section: 'ton-kho',
        title: 'Kho thuốc',
        detail: 'Tra cứu tồn theo lô và hạn dùng, theo dõi thuốc đã nhập.',
        icon: Boxes,
    },
    {
        section: 'nhap-kho',
        title: 'Nhập thuốc vào kho',
        detail: 'Lập phiếu nhập và ghi nhận số lượng, số lô, hạn dùng.',
        icon: PackagePlus,
    },
    {
        section: 'don-ban-hang',
        title: 'Bán hàng',
        detail: 'Tìm thuốc bằng mã vạch, thanh toán và quản lý đơn bán.',
        icon: ShoppingBag,
    },
    {
        section: 'thanh-toan',
        title: 'Thanh toán',
        detail: 'Kiểm tra chi phí và ghi nhận tiền mặt hoặc chuyển khoản.',
        icon: CircleDollarSign,
    },
    {
        section: 'lien-thong-don-thuoc',
        title: 'Liên thông đơn thuốc',
        detail: 'Theo dõi kết quả gửi đơn lên Cổng Đơn thuốc Quốc gia.',
        icon: FileUp,
    },
    {
        section: 'danh-muc-thuoc',
        title: 'Danh mục thuốc',
        detail: 'Quản lý thuốc, hoạt chất, đơn vị tính và giá.',
        icon: Pill,
    },
    {
        section: 'danh-muc-dich-vu',
        title: 'Danh mục dịch vụ',
        detail: 'Tra cứu và cập nhật dịch vụ, đơn vị tính và giá.',
        icon: ListChecks,
    },
    {
        section: 'cau-hinh-danh-muc',
        title: 'Cấu hình danh mục',
        detail: 'Quản lý nhóm và trạng thái sử dụng của danh mục.',
        icon: ClipboardList,
    },
    {
        section: 'cau-hinh-tham-so',
        title: 'Cấu hình hệ thống',
        detail: 'Thiết lập tham số vận hành cho từng cơ sở y tế.',
        icon: Settings2,
    },
] satisfies {
    section: HisModule;
    tab?: string;
    title: string;
    detail: string;
    icon: typeof Stethoscope;
}[];

const guideUrl = '/huong-dan/os-his.html';

export function Overview() {
    return (
        <div className="his-overview">
            <section
                className="his-overview-hero"
                aria-labelledby="his-overview-title"
            >
                <div className="his-overview-intro">
                    <p className="his-overview-version">
                        CareOne <span>·</span> Phiên bản 1.0.0
                    </p>
                    <h1 id="his-overview-title">
                        Phần mềm quản lý
                        <br />
                        phòng khám
                    </h1>
                    <p className="his-overview-lead">
                        Quản lý quy trình khám ngoại trú, từ hồ sơ bệnh nhân và
                        chỉ định đến kê đơn, kho thuốc và thanh toán.
                    </p>
                    <div className="his-overview-actions">
                        <Link
                            className="his-overview-button his-overview-button--primary"
                            href={sectionUrl('kham-benh')}
                        >
                            Mở Khám bệnh{' '}
                            <ArrowRight size={17} aria-hidden="true" />
                        </Link>
                        <a className="his-overview-button" href={guideUrl}>
                            <BookOpen size={17} aria-hidden="true" /> Tài liệu
                            hướng dẫn
                        </a>
                    </div>
                </div>
                <img
                    className="his-overview-image"
                    src="/images/phong-kham-tu-van.webp"
                    alt="Bác sĩ tư vấn tại phòng khám"
                    fetchPriority="high"
                />
            </section>

            <section
                className="his-overview-section"
                aria-labelledby="his-overview-modules"
            >
                <h2 id="his-overview-modules">Chức năng chính</h2>
                <div className="his-overview-grid">
                    {features.map(
                        ({ section, tab, title, detail, icon: Icon }) => (
                            <Link
                                className="his-overview-feature"
                                href={
                                    sectionUrl(section) +
                                    (tab ? '?tab=' + tab : '')
                                }
                                key={title}
                            >
                                <span className="his-overview-icon">
                                    <Icon size={21} aria-hidden="true" />
                                </span>
                                <div>
                                    <h3>{title}</h3>
                                    <p>{detail}</p>
                                </div>
                                <ArrowUpRight
                                    className="his-overview-feature-arrow"
                                    size={16}
                                    aria-hidden="true"
                                />
                            </Link>
                        ),
                    )}
                </div>
            </section>

            <section
                className="his-overview-section his-overview-learning"
                aria-labelledby="his-overview-learning"
            >
                <div>
                    <h2 id="his-overview-learning">Hướng dẫn sử dụng</h2>
                    <p>
                        Xem quy trình minh họa từ lúc lưu hồ sơ đến khi xử trí
                        và thanh toán cho một lượt khám.
                    </p>
                    <a className="his-overview-guide-link" href={guideUrl}>
                        Đọc hướng dẫn từng bước{' '}
                        <ArrowRight size={16} aria-hidden="true" />
                    </a>
                </div>
                <figure>
                    <video
                        aria-label="Video minh họa quy trình khám bệnh"
                        controls
                        playsInline
                        preload="metadata"
                        poster="/huong-dan/quy-trinh-kham.webp"
                        width={960}
                        height={540}
                    >
                        <source
                            src="/huong-dan/quy-trinh-kham.webm"
                            type="video/webm"
                        />
                        Trình duyệt của bạn không phát được video.{' '}
                        <a href={guideUrl}>Đọc hướng dẫn từng bước</a>.
                    </video>
                    <figcaption>Video minh họa quy trình khám bệnh</figcaption>
                </figure>
            </section>
        </div>
    );
}
