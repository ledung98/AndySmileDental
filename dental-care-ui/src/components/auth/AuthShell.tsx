// Khung giao diện chung của trang đăng nhập và đăng ký: panel ảnh bên trái, form bên phải.
import { Link } from "react-router-dom";
import logo from "../../assets/logo.png";

const BG_IMAGE =
  "https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=1200&q=80";

interface AuthShellProps {
  title: string;
  subtitle: string;
  // Dòng liên kết chuyển qua trang xác thực còn lại, đặt dưới card
  footer: React.ReactNode;
  children: React.ReactNode;
}

export default function AuthShell({ title, subtitle, footer, children }: AuthShellProps) {
  return (
    <div className="min-h-screen flex overflow-hidden bg-surface-raised font-sans antialiased">
      {/* PANEL ẢNH (trái) */}
      <div
        className="hidden lg:block relative overflow-hidden w-1/2 shrink-0"
        style={{
          backgroundImage: `url(${BG_IMAGE})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="absolute inset-0 bg-dental-950/30" />
        <div className="absolute inset-0 bg-linear-to-t from-dental-950/90 via-dental-900/40 to-transparent" />

        {/* Góc vát mép phải, nối với form */}
        <div
          className="absolute top-0 h-full w-16 bg-surface-raised"
          style={{ clipPath: "polygon(100% 0, 100% 100%, 0% 100%)", right: "-1px" }}
        />

        <div className="absolute bottom-14 left-12 right-16 z-10">
          <h2 className="text-white text-4xl font-semibold leading-tight tracking-tight">
            Chăm sóc nụ cười<br />của bạn mỗi ngày.
          </h2>
          <p className="text-white/90 mt-3 text-sm leading-relaxed max-w-sm">
            Đặt lịch khám, theo dõi hồ sơ điều trị và kết nối với bác sĩ chuyên nghiệp.
          </p>
          <ul className="mt-6 space-y-2.5">
            {[
              { icon: "ph-certificate", text: "Bác sĩ có chứng chỉ hành nghề" },
              { icon: "ph-calendar-check", text: "Đặt lịch online trong vài bước" },
              { icon: "ph-shield-check", text: "Chi phí minh bạch, không phát sinh" },
            ].map((item) => (
              <li key={item.text} className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                  <i className={`ph-duotone ${item.icon} text-dental-200 text-sm`}></i>
                </div>
                <span className="text-sm text-white">{item.text}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* PANEL FORM (phải) */}
      <div className="flex flex-col items-center justify-center overflow-y-auto bg-surface-raised min-h-screen w-full lg:w-1/2 shrink-0">
        <div className="w-full max-w-sm flex flex-col items-center py-12 px-6">
          <img src={logo} alt="AndySmile Dental" className="w-26 h-26 object-contain" />
          <span className="mt-3 badge badge-success text-xs">Phòng khám nha khoa</span>

          <h1 className="text-2xl font-semibold text-ink mt-4 text-center tracking-tight">{title}</h1>
          <p className="text-sm text-muted mt-1 text-center">{subtitle}</p>

          {/* Card form */}
          <div className="w-full mt-7 bg-brand-soft rounded-2xl border border-brand/15 px-7 py-8 shadow-[0_4px_24px_rgba(0,0,0,0.06)]">
            {children}
          </div>

          <p className="mt-6 text-center text-sm text-muted">{footer}</p>

          <div className="mt-6 flex flex-col items-center gap-2">
            <Link
              to="/"
              className="text-xs text-brand hover:text-brand transition-colors flex items-center gap-1"
            >
              <i className="ph-bold ph-arrow-left text-xs"></i>
              Quay về trang chủ
            </Link>
            <p className="text-xs text-placeholder">
              © {new Date().getFullYear()} AndySmile Dental. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
