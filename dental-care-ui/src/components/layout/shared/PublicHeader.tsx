import { useEffect, useState } from "react";
import { useNavigate, Link, NavLink, useLocation } from "react-router-dom";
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
  const location = useLocation();
  // Menu thả xuống trên màn hình hẹp, thay cho thanh nav bị ẩn dưới md
  const [mobileOpen, setMobileOpen] = useState(false);

  // Đổi trang thì đóng menu mobile; so sánh ngay lúc render thay vì effect để không render thừa
  const routeKey = `${location.pathname}${location.hash}`;
  const [menuRouteKey, setMenuRouteKey] = useState(routeKey);
  if (menuRouteKey !== routeKey) {
    setMenuRouteKey(routeKey);
    setMobileOpen(false);
  }

  // Esc để đóng menu mobile
  useEffect(() => {
    if (!mobileOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [mobileOpen]);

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
              className="btn btn-draw transition-all duration-200 hidden! md:inline-flex!"
            >
              {isAuthenticated ? "Trang cá nhân" : "Đăng nhập"}
              <span className="draw-sides" aria-hidden="true" />
            </button>
          ) : (
            <button
              onClick={goToMyArea}
              className="btn btn-secondary hidden! md:inline-flex! transition-all duration-200 hover:border-dental-300 hover:shadow-sm hover:-translate-y-0.5"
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
          {/* Nút mở menu trên mobile */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="btn-icon h-11! w-11! md:hidden!"
            aria-label={mobileOpen ? "Đóng menu" : "Mở menu"}
            aria-expanded={mobileOpen}
            aria-controls="public-mobile-menu"
          >
            <i className={`ph-bold ${mobileOpen ? "ph-x" : "ph-list"} text-xl`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Menu mobile: liệt kê lại các mục nav và nút tài khoản */}
      {mobileOpen && (
        <nav
          id="public-mobile-menu"
          aria-label="Menu chính"
          className="md:hidden border-t border-neutral-200/60 bg-surface-raised px-5 py-3"
        >
          <ul className="flex flex-col text-sm font-medium text-neutral-700">
            {variant === "landing"
              ? [...LANDING_NAV.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className="flex min-h-11 items-center rounded-xl px-3 hover:bg-dental-50"
                    >
                      {item.label}
                    </a>
                  </li>
                )),
                <li key="doctors">
                  <Link to="/doctors" className="flex min-h-11 items-center rounded-xl px-3 hover:bg-dental-50">
                    Tìm bác sĩ
                  </Link>
                </li>]
              : DEFAULT_NAV.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === "/"}
                      className={({ isActive }) =>
                        `flex min-h-11 items-center rounded-xl px-3 hover:bg-dental-50 ${isActive ? "text-dental-600" : ""}`
                      }
                    >
                      {item.label}
                    </NavLink>
                  </li>
                ))}
            <li className="mt-2 border-t border-neutral-200/60 pt-2">
              <button
                type="button"
                onClick={goToMyArea}
                className="flex min-h-11 w-full items-center rounded-xl px-3 text-left text-dental-600 hover:bg-dental-50"
              >
                {isAuthenticated ? "Trang cá nhân" : "Đăng nhập"}
              </button>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
