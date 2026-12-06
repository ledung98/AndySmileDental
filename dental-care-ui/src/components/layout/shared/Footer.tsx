import { Link, useNavigate } from "react-router-dom";
import logo from "../../../assets/logo.png";

interface SocialItem {
  label: string;
  icon: string;
  href: string;
}

interface QuickLinkItem {
  href: string;
  label: string;
  isExternal?: boolean;
}

interface WorkingHourItem {
  day: string;
  time: string;
}

const SOCIAL_LINKS: SocialItem[] = [
  { label: "Facebook", icon: "ph-facebook-logo", href: "https://facebook.com" }, // TODO: Thay bằng Fanpage chính thức
  { label: "Zalo", icon: "ph-chat-circle-dots", href: "https://zalo.me" }, // TODO: Thay bằng Zalo OA chính thức
  { label: "YouTube", icon: "ph-youtube-logo", href: "https://youtube.com" }, // TODO: Thay bằng channel YouTube
  {
    label: "Instagram",
    icon: "ph-instagram-logo",
    href: "https://instagram.com",
  },
];

const QUICK_LINKS: QuickLinkItem[] = [
  { href: "#bang-gia", label: "Bảng giá dịch vụ" },
  { href: "#bac-si", label: "Đội ngũ bác sĩ" },
  { href: "#uu-dai", label: "Ưu đãi" },
  { href: "#cam-ket", label: "Cam kết chất lượng" },
  { href: "/booking", label: "Đặt lịch khám", isExternal: false },
];

const WORKING_HOURS: WorkingHourItem[] = [
  { day: "Thứ 2 – Thứ 7", time: "8:00 – 20:00" },
  { day: "Chủ nhật", time: "8:00 – 17:00" },
];

// wide: trang chủ rộng tới 1600px như header và nội dung; các trang khác giữ 1152px
export default function Footer({ wide = false }: { wide?: boolean }) {
  const navigate = useNavigate();

  return (
    <footer className="footer-container">
      <div className={`${wide ? "max-w-400" : "max-w-6xl"} mx-auto px-5 pt-14 pb-8`}>
        {/*
          YÊU CẦU 4 & 5: Hierarchy Layout & Spacing
          - Đổi Grid từ 4 cột bằng nhau sang layout cân đối: Cột 1 chiếm rộng hơn (lg:col-span-5), 
            3 cột còn lại chiếm (lg:col-span-2, lg:col-span-2.5, lg:col-span-2.5) trên 12-column grid.
        */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* CỘT 1: Thương hiệu & Mô tả (4.5 / 12) */}
          <div className="lg:col-span-4">
            <div className="flex items-center gap-3">
              {/* YÊU CẦU 6: Tăng nhẹ kích thước Logo (w-9 h-9) */}
              <img
                src={logo}
                alt="AndySmile Dental Logo"
                className="w-9 h-9 object-contain rounded-lg bg-white/90 p-1 shrink-0"
              />
              <span className="text-base font-bold text-white tracking-tight">
                AndySmile
                <span style={{ color: "var(--color-dental-300)" }}>.</span>
              </span>
            </div>

            <p className="mt-4 footer-text max-w-sm">
              Phòng khám nha khoa uy tín, đồng hành cùng bạn chăm sóc nụ cười
              mỗi ngày với đội ngũ bác sĩ chuyên môn cao và quy trình minh bạch.
            </p>

            {/* YÊU CẦU 1 & 7 & 10: Social Icons dùng CSS class, không JS event, link semantic */}
            <div className="mt-5 flex items-center gap-3">
              {SOCIAL_LINKS.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={item.label}
                  className="footer-social-btn"
                >
                  <i
                    className={`ph-bold ${item.icon} text-base`}
                    aria-hidden="true"
                  />
                </a>
              ))}
            </div>
          </div>

          {/* CỘT 2: Liên kết nhanh (2.5 / 12) */}
          <div className="lg:col-span-2 sm:pl-2">
            <h3 className="footer-title">Liên kết nhanh</h3>
            <ul className="space-y-2.5">
              {QUICK_LINKS.map((link) => {
                const isInternalRoute = link.href.startsWith("/");

                return (
                  <li key={link.href}>
                    {isInternalRoute ? (
                      <Link to={link.href} className="footer-nav-link">
                        {link.label}
                      </Link>
                    ) : (
                      <a href={link.href} className="footer-nav-link">
                        {link.label}
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* CỘT 3: Thông tin liên hệ (3 / 12) */}
          <div className="lg:col-span-3">
            <h3 className="footer-title">Liên hệ</h3>
            <ul className="space-y-3.5 footer-text">
              <li className="flex items-start gap-2.5">
                <i
                  className="ph-bold ph-map-pin text-base mt-1 footer-icon-accent"
                  aria-hidden="true"
                />
                <span>123 Đường Nguyễn Văn Cừ, Quận 5, TP. Hồ Chí Minh</span>
              </li>
              <li className="flex items-center gap-2.5">
                <i
                  className="ph-bold ph-phone text-base footer-icon-accent"
                  aria-hidden="true"
                />
                <a href="tel:19001234" className="footer-contact-link">
                  1900 1234
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <i
                  className="ph-bold ph-envelope-simple text-base footer-icon-accent"
                  aria-hidden="true"
                />
                <a
                  href="mailto:lienhe@andysmiledental.vn"
                  className="footer-contact-link break-all"
                >
                  lienhe@andysmiledental.vn
                </a>
              </li>
            </ul>
          </div>

          {/* CỘT 4: Giờ làm việc & Đặt lịch (2.5 / 12) */}
          <div className="lg:col-span-3">
            <h3 className="footer-title">Giờ làm việc</h3>
            <ul className="space-y-2.5 footer-text">
              {WORKING_HOURS.map((schedule) => (
                <li
                  key={schedule.day}
                  className="flex items-center justify-between gap-2"
                >
                  <span>{schedule.day}</span>
                  <span className="text-white font-medium">
                    {schedule.time}
                  </span>
                </li>
              ))}
            </ul>

            {/* YÊU CẦU 8: Giữ nguyên button hiệu ứng btn-spin-glow có sẵn */}
            <button
              type="button"
              onClick={() => navigate("/booking")}
              className="mt-5 btn btn-spin-glow w-full justify-center active:scale-[0.98]"
            >
              <i
                className="ph-bold ph-calendar-plus text-base"
                aria-hidden="true"
              />
              <span>Đặt lịch ngay</span>
            </button>
          </div>
        </div>

        {/* YÊU CẦU 9: Bottom Footer - Tinh chỉnh Divider & Hierarchy typography */}
        <div className="mt-12 pt-6 footer-divider flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="footer-muted text-center sm:text-left">
            © {new Date().getFullYear()} AndySmile Dental. All rights reserved.
          </p>
          <p className="footer-legal-text text-center sm:text-right">
            Giấy phép hoạt động khám chữa bệnh số 00000/GPHĐ-SYT
          </p>
        </div>
      </div>
    </footer>
  );
}
