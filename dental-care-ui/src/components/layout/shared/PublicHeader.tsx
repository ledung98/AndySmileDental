import { useEffect, useState, type ReactNode } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import logo from "../../../assets/logo.png";
import useAuthStore from "../../../store/authStore";
import MegaMenu, { MobileMenu } from "./MegaMenu";

interface PublicHeaderProps {
  /**
   * Từ bản thiết kế v3 mọi trang công khai dùng chung một menu xổ.
   * "landing" chỉ còn đổi độ rộng: trang chủ rộng tới 1600px, các trang khác giữ 1280px cho khớp nội dung của chúng.
   */
  variant?: "landing" | "default";
  /**
   * "draw"   — hiệu ứng btn-draw + draw-sides (dùng cho LandingPage)
   * "plain"  — btn-secondary thường (dùng cho các trang còn lại)
   */
  buttonStyle?: "draw" | "plain";
  // Trang trí theo theme lễ hội đặt cuối header (ví dụ dây đèn); header là sticky nên trang trí bám theo khi cuộn
  decoration?: ReactNode;
}

// Map định tuyến theo Role người dùng
const ROLE_ROUTE: Record<string, string> = {
  ADMIN: "/admin/dashboard",
  DOCTOR: "/doctor/dashboard",
  RECEPTIONIST: "/receptionist/checkin",
  PATIENT: "/patient/profiles",
};

export default function PublicHeader({ variant = "default", buttonStyle = "plain", decoration }: PublicHeaderProps) {
  const navigate = useNavigate();
  const { isAuthenticated, role } = useAuthStore();
  const location = useLocation();
  // Menu thả xuống trên màn hình hẹp, thay cho thanh nav bị ẩn dưới lg
  const [mobileOpen, setMobileOpen] = useState(false);

  // Đổi trang thì đóng menu mobile; so sánh ngay lúc render thay vì effect để không render thừa
  const routeKey = `${location.pathname}${location.search}${location.hash}`;
  const [menuRouteKey, setMenuRouteKey] = useState(routeKey);
  if (menuRouteKey !== routeKey) {
    setMenuRouteKey(routeKey);
    setMobileOpen(false);
  }

  // Đã cuộn khỏi đầu trang thì header có bóng nhẹ để tách khỏi nội dung
  const [scrolled, setScrolled] = useState(() => window.scrollY > 8);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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
    navigate((role && ROLE_ROUTE[role]) || "/patient/profiles");
  }

  // Mở trang đăng ký riêng
  function goToRegister() {
    setMobileOpen(false);
    navigate("/register");
  }

  return (
    <header
      className={`public-header sticky top-0 z-40 border-b bg-surface-raised/95 backdrop-blur transition-shadow duration-200 ${
        scrolled ? "border-line shadow-[0_1px_8px_rgba(15,23,42,0.06)]" : "border-line/60"
      }`}
    >
      <div className={`${variant === "landing" ? "max-w-400" : "max-w-7xl"} mx-auto px-5 h-18 flex items-center gap-6 justify-between`}>
        <Link to="/" className="public-header-logo relative flex shrink-0 items-center gap-2.5">
          <img src={logo} alt="" className="w-10 h-10 object-contain" />
          <span className="text-lg font-semibold text-ink tracking-tight">AndySmile</span>
          <span className="sr-only">Dental, về trang chủ</span>
        </Link>

        <MegaMenu />

        <div className="flex shrink-0 items-center gap-3">
          {/* Chỗ nút chính dành cho "Đăng ký"; đặt lịch đã có nút nổi và các nút trong trang */}
          {isAuthenticated ? (
            <button type="button" onClick={goToMyArea} className="btn btn-primary hidden! md:inline-flex!">
              Trang cá nhân
            </button>
          ) : (
            <>
              {buttonStyle === "draw" ? (
                <button type="button" onClick={goToMyArea} className="btn btn-draw hidden! md:inline-flex!">
                  Đăng nhập
                  <span className="draw-sides" aria-hidden="true" />
                </button>
              ) : (
                <button type="button" onClick={goToMyArea} className="btn btn-secondary hidden! md:inline-flex!">
                  Đăng nhập
                </button>
              )}
              <button type="button" onClick={goToRegister} className="btn btn-primary max-md:px-3!">
                Đăng ký
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="btn-icon h-11! w-11! lg:hidden!"
            aria-label={mobileOpen ? "Đóng menu" : "Mở menu"}
            aria-expanded={mobileOpen}
            aria-controls="public-mobile-menu"
          >
            <i className={`ph-bold ${mobileOpen ? "ph-x" : "ph-list"} text-xl`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {mobileOpen && (
        <MobileMenu
          isAuthenticated={isAuthenticated}
          onAccount={goToMyArea}
          onRegister={goToRegister}
        />
      )}
      {decoration}
    </header>
  );
}
