import { useNavigate, Link, NavLink } from "react-router-dom";
import logo from "../../../assets/logo.png";
import useAuthStore from "../../../store/authStore";

interface PublicHeaderProps {
  /**
   * "landing"  — nav dạng anchor scroll (#bang-gia, #bac-si, ...) dùng cho LandingPage
   * "default"  — nav dạng link thật (Trang chủ, Tìm bác sĩ, Đặt lịch) dùng cho các trang public còn lại
   */
  variant?: "landing" | "default";
  /**
   * "draw"   — hiệu ứng btn-draw + draw-sides (dùng cho LandingPage)
   * "plain"  — btn-secondary thường (dùng cho các trang còn lại)
   */
  buttonStyle?: "draw" | "plain";
}

// Nav items cho variant landing (anchor links trong trang)
const LANDING_NAV = [
  { href: "#bang-gia", label: "Bảng giá" },
  { href: "#bac-si", label: "Bác sĩ" },
  { href: "#uu-dai", label: "Ưu đãi" },
  { href: "#cam-ket", label: "Cam kết" },
];

// Nav items cho variant default (link điều hướng thật)
const DEFAULT_NAV = [
  { to: "/", label: "Trang chủ" },
  { to: "/doctors", label: "Tìm bác sĩ" },
  { to: "/booking", label: "Đặt lịch" },
];

// Map định tuyến theo Role người dùng
const ROLE_ROUTE: Record<string, string> = {
  ADMIN: "/admin/dashboard",
  DOCTOR: "/doctor/dashboard",
  RECEPTIONIST: "/receptionist/checkin",
  PATIENT: "/patient/profiles",
};

export default function PublicHeader({
  variant = "default",
  buttonStyle = "plain",
}: PublicHeaderProps) {
  const navigate = useNavigate();
  const { isAuthenticated, role } = useAuthStore();

  // Điều hướng "Khu vực của tôi" theo role nếu đã đăng nhập
  function goToMyArea() {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    const targetRoute = (role && ROLE_ROUTE[role]) || "/patient/profiles";
    navigate(targetRoute);
  }

  return (
    <header className="public-header sticky top-0 z-30 bg-[color-mix(in_srgb,var(--color-surface)_90%,transparent)] backdrop-blur-sm border-b border-neutral-200/60">
      <div className="max-w-7xl mx-auto px-5 h-17.5 flex items-center justify-between">
        {/* Logo */}
        <Link
          to="/"
          className="flex items-center gap-2.5 hover:scale-[1.02] transition-transform duration-200"
        >
          <img
            src={logo}
            alt="AndySmile Dental"
            className="w-10 h-10 object-contain"
          />
          <span className="text-lg font-bold text-neutral-900 tracking-tight">
            AndySmile<span className="text-dental-500">.</span>
          </span>
        </Link>

        {/* Nav */}
        <nav className="hidden md:flex items-center gap-1.5 text-sm font-medium text-neutral-600">
          {variant === "landing" ? (
            <>
              {LANDING_NAV.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="nav-item nav-draw"
                >
                  {item.label}
                </a>
              ))}
              {/* "Tìm bác sĩ" là link thật, không phải anchor */}
              <Link to="/doctors" className="nav-item nav-draw">
                Tìm bác sĩ
              </Link>
            </>
          ) : (
            <>
              {DEFAULT_NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  className={({ isActive }) =>
                    `nav-item ${isActive ? "nav-item-active" : ""}`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </>
          )}
        </nav>

        {/* Nút hành động */}
        <div className="flex items-center gap-3">
          {buttonStyle === "draw" ? (
            <button
              onClick={goToMyArea}
              className="btn btn-draw transition-all duration-200"
            >
              {isAuthenticated ? "Trang cá nhân" : "Đăng nhập"}
              <span className="draw-sides" aria-hidden="true" />
            </button>
          ) : (
            <button
              onClick={goToMyArea}
              className="btn btn-secondary transition-all duration-200 hover:border-dental-300 hover:shadow-sm hover:-translate-y-0.5"
            >
              {isAuthenticated ? "Trang cá nhân" : "Đăng nhập"}
            </button>
          )}
          <button
            onClick={() => navigate("/booking")}
            className="btn btn-primary btn-pulse-glow transition-all duration-200 hover:shadow-md hover:shadow-dental-700/20 hover:-translate-y-0.5"
          >
            Đặt lịch ngay
          </button>
        </div>
      </div>
    </header>
  );
}
