import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, ClipboardList, HeartPulse, Pill, Stethoscope } from 'lucide-react';
import { dashboard, home, login, logout, register } from '@/routes';
import { edit as profile } from '@/routes/profile';
import type { User } from '@/types/auth';
import '../../css/clinic-landing.css';

const services = [
    { icon: Stethoscope, title: 'Khám lâm sàng', body: 'Trao đổi với bác sĩ về triệu chứng, tiền sử và những vấn đề sức khỏe bạn đang quan tâm.' },
    { icon: ClipboardList, title: 'Chỉ định dịch vụ', body: 'Bác sĩ giải thích các bước kiểm tra cần thiết và trao đổi kết quả trong quá trình khám.' },
    { icon: Pill, title: 'Tư vấn dùng thuốc', body: 'Nhận hướng dẫn về cách dùng thuốc và thời điểm tái khám theo chỉ định của bác sĩ.' },
];

export default function Welcome({ terms = false }: { terms?: boolean }) {
    const { auth } = usePage<{ auth: { user: User | null } }>().props;
    const user = auth.user;
    const staff = Number(user?.csytid) > 0;
    const accountHref = staff || !user?.email_verified_at ? dashboard() : profile();

    return (
        <div className="clinic-site">
            <Head title={terms ? 'Điều khoản sử dụng' : 'Phòng khám CareOne'} />
            <a className="clinic-skip" href="#noi-dung">Chuyển đến nội dung</a>
            <header className="clinic-header">
                <div className="clinic-wrap clinic-header__inner">
                    <Link href={home()} className="clinic-brand">
                        <span className="clinic-brand__icon"><HeartPulse aria-hidden="true" /></span>
                        <span>Phòng khám <strong>CareOne</strong></span>
                    </Link>
                    {!terms && <nav className="clinic-nav" aria-label="Nội dung trang">
                        <a href="#gioi-thieu">Giới thiệu</a>
                        <a href="#dich-vu">Dịch vụ</a>
                    </nav>}
                    <div className="clinic-header__actions">
                        {user ? (
                            <>
                                <Link href={logout()} as="button" className="clinic-button clinic-button--quiet">Đăng xuất</Link>
                                <Link href={accountHref} className="clinic-button clinic-button--primary">
                                    {staff ? 'Vào hệ thống' : user.email_verified_at ? 'Tài khoản' : 'Xác minh email'}
                                </Link>
                            </>
                        ) : (
                            <>
                                <Link href={login()} className="clinic-button clinic-button--quiet">Đăng nhập</Link>
                                <Link href={register()} className="clinic-button clinic-button--primary">Đăng ký</Link>
                            </>
                        )}
                    </div>
                </div>
            </header>
            {terms ? (
                <main id="noi-dung" className="clinic-wrap clinic-terms">
                    <h1>Điều khoản sử dụng</h1>
                    <p>Điều khoản này áp dụng khi bạn tạo và sử dụng tài khoản trên trang Phòng khám CareOne.</p>
                    <h2>Tài khoản</h2>
                    <p>Hãy cung cấp thông tin chính xác, bảo mật mật khẩu và dùng email mà bạn có quyền truy cập để xác minh tài khoản.</p>
                    <h2>Thông tin đăng ký</h2>
                    <p>Hệ thống lưu họ tên, số điện thoại, tên và địa chỉ phòng khám để tạo tài khoản và hồ sơ cơ sở y tế. Email được dùng để xác minh tài khoản và hỗ trợ khôi phục mật khẩu. Hệ thống ghi nhận thời điểm bạn đồng ý với các điều khoản này.</p>
                    <h2>Sử dụng trang</h2>
                    <p>Mỗi phòng khám đăng ký được cấp mã cơ sở riêng. Sau khi xác minh email, bạn có thể đăng nhập và sử dụng dữ liệu thuộc cơ sở của mình.</p>
                    <h2>Thông tin dịch vụ</h2>
                    <p>Nội dung trên trang giúp bạn tìm hiểu quy trình khám. Việc thăm khám và điều trị được trao đổi trực tiếp với bác sĩ.</p>
                </main>
            ) : (
                <main id="noi-dung">
                    <section className="clinic-hero" id="gioi-thieu" aria-labelledby="clinic-title">
                        <div className="clinic-wrap clinic-hero__inner">
                            <div className="clinic-hero__copy">
                                <p className="clinic-kicker">CHĂM SÓC NGOẠI TRÚ</p>
                                <h1 id="clinic-title">Chăm sóc sức khỏe, <em>bắt đầu từ lắng nghe.</em></h1>
                                <p>Tìm hiểu quy trình khám tại phòng khám, từ trao đổi triệu chứng đến chỉ định dịch vụ và hướng dẫn dùng thuốc.</p>
                                {user?.email_verified_at && !staff && <p className="clinic-verified" role="status">Email của bạn đã được xác minh.</p>}
                                <div className="clinic-hero__actions">
                                    <Link href={user ? accountHref : register()} className="clinic-button clinic-button--primary">
                                        {user ? (staff ? 'Vào hệ thống' : user.email_verified_at ? 'Tài khoản của tôi' : 'Xác minh email') : 'Đăng ký tài khoản'}
                                        <ArrowRight size={18} aria-hidden="true" />
                                    </Link>
                                    <a href="#dich-vu" className="clinic-button clinic-button--outline">Xem dịch vụ</a>
                                </div>
                            </div>
                            <figure className="clinic-hero__image">
                                <img src="/images/phong-kham-tu-van.webp" alt="Bác sĩ trao đổi với người đến khám trong phòng tư vấn" width={1180} height={885} fetchPriority="high" />
                                <figcaption>Ảnh minh họa</figcaption>
                            </figure>
                        </div>
                    </section>
                    <section className="clinic-services clinic-wrap" id="dich-vu" aria-labelledby="clinic-services-title">
                        <p className="clinic-kicker">DỊCH VỤ PHÒNG KHÁM</p>
                        <h2 id="clinic-services-title">Từ thăm khám đến theo dõi</h2>
                        <div className="clinic-service-grid">
                            {services.map(({ icon: Icon, title, body }) => (
                                <article key={title} className="clinic-service">
                                    <span className="clinic-service__icon"><Icon size={23} aria-hidden="true" /></span>
                                    <h3>{title}</h3>
                                    <p>{body}</p>
                                </article>
                            ))}
                        </div>
                    </section>
                </main>
            )}
            <footer className="clinic-footer">
                <div className="clinic-wrap clinic-footer__inner">
                    <span>Phòng khám CareOne</span>
                    <Link href="/dieu-khoan-su-dung">Điều khoản sử dụng</Link>
                </div>
            </footer>
        </div>
    );
}
