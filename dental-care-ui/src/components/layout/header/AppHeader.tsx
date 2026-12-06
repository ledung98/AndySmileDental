import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import useAuthStore from "../../../store/authStore";
import NotificationDropdown from "./NotificationDropdown";

interface AppHeaderProps {
  title?: string;
  userName: string;

  // Role dùng cho logic, ví dụ: "PATIENT", "ADMIN", "DOCTOR", "RECEPTIONIST"
  role?: string;

  // Role hiển thị trên UI
  roleLabel: string;

  email?: string;
  phone?: string;
  address?: string;
  profilePath: string;
  avatarUrl?: string;
  onOpenSidebar?: () => void;
}

// Lấy chữ cái đầu của họ và tên cuối để tạo avatar chữ
function getInitials(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length === 0) return "U";
  if (words.length === 1) return words[0].charAt(0).toUpperCase();
  return (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase();
}

export default function AppHeader({
  userName,
  role,
  roleLabel,
  email,
  phone,
  address,
  profilePath,
  avatarUrl,
  onOpenSidebar,
}: AppHeaderProps) {
  const navigate = useNavigate();
  const { clearAuth } = useAuthStore();

  const [profileOpen, setProfileOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return (
      localStorage.theme === "dark" ||
      (!("theme" in localStorage) &&
        window.matchMedia("(prefers-color-scheme: dark)").matches)
    );
  });

  const profileRef = useRef<HTMLDivElement>(null);

  const normalizedRole = role?.trim().toUpperCase();
  const isPatient = normalizedRole === "PATIENT";

  // Áp dụng class dark lên <html> và lưu preference vào localStorage
  useEffect(() => {
    const html = document.documentElement;
    if (isDarkMode) {
      html.classList.add("dark");
      localStorage.theme = "dark";
    } else {
      html.classList.remove("dark");
      localStorage.theme = "light";
    }
  }, [isDarkMode]);

  // Đóng profile dropdown khi click bên ngoài
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    clearAuth();
    toast.success("Đã đăng xuất tài khoản");
    navigate("/login");
  };

  const handleProfile = () => {
    setProfileOpen(false);
    navigate(profilePath);
  };

  return (
    <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between border-b border-line/60 bg-surface-raised px-4 shadow-xs md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        {/* Nút mở menu điều hướng trên màn hình hẹp, sidebar đã trượt ra ngoài nên cần nút này */}
        {onOpenSidebar && (
          <button
            type="button"
            onClick={onOpenSidebar}
            className="btn-icon h-11! w-11! shrink-0 md:hidden!"
            aria-label="Mở menu điều hướng"
          >
            <i className="ph-bold ph-list text-xl" aria-hidden="true" />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold tracking-tight text-ink sm:text-lg">
            AndySmile Dental Clinic
          </h1>
          <p className="hidden text-[11px] font-medium text-muted sm:block">
            Phòng khám Nha khoa
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {/* Notification — tự quản lý state bên trong */}
        <NotificationDropdown isPatient={isPatient} />

        {/* Dark mode toggle */}
        <button
          onClick={() => setIsDarkMode((prev) => !prev)}
          className="btn-icon group shadow-xs"
          aria-label="Chuyển giao diện sáng tối"
        >
          <i
            className={`ph-bold ${
              isDarkMode ? "ph-sun text-amber-500" : "ph-moon"
            } text-lg transition-transform duration-300 group-hover:rotate-12`}
          />
        </button>

        <div className="hidden h-7 w-px bg-line sm:block" />

        {/* Profile dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => {
              setProfileOpen((prev) => !prev);
            }}
            className={`group flex items-center gap-2 rounded-xl border px-1.5 py-1.5 transition-all duration-200 ${
              profileOpen
                ? "border-brand/25 bg-brand-soft"
                : "border-transparent hover:border-brand/25 hover:bg-brand-soft/60"
            }`}
            aria-label="Thông tin tài khoản"
          >
            <div className="hidden text-right lg:block">
              <p className="max-w-35 truncate text-xs font-semibold text-ink">
                {userName}
              </p>
              <p className="text-[10px] font-medium text-muted">
                {roleLabel}
              </p>
            </div>

            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={userName}
                className="h-8 w-8 rounded-xl border border-line object-cover shadow-xs"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand text-[11px] font-semibold text-on-brand shadow-xs">
                {getInitials(userName)}
              </div>
            )}

            <i
              className={`ph-bold ph-caret-down hidden text-xs text-muted transition-transform duration-200 sm:block ${
                profileOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-line bg-surface-raised shadow-xl">
              {/* Profile header */}
              <div className="border-b border-line bg-surface-subtle/70 px-4 py-4">
                <div className="flex items-center gap-3">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={userName}
                      className="h-11 w-11 rounded-xl border border-line object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand text-sm font-semibold text-on-brand">
                      {getInitials(userName)}
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {userName}
                    </p>
                    <span className="mt-1 inline-flex rounded-md bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold text-brand">
                      {roleLabel}
                    </span>
                  </div>
                </div>
              </div>

              {/* Thông tin liên hệ */}
              <div className="border-b border-line px-4 py-3">
                {email && (
                  <div className="flex items-start gap-3 py-1.5">
                    <i className="ph-duotone ph-envelope mt-0.5 text-base text-muted" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-muted">
                        Email
                      </p>
                      <p className="truncate text-xs font-medium text-ink">
                        {email}
                      </p>
                    </div>
                  </div>
                )}

                {phone && (
                  <div className="flex items-start gap-3 py-1.5">
                    <i className="ph-duotone ph-phone mt-0.5 text-base text-muted" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-muted">
                        Số điện thoại
                      </p>
                      <p className="truncate text-xs font-medium text-ink">
                        {phone}
                      </p>
                    </div>
                  </div>
                )}

                {address && (
                  <div className="flex items-start gap-3 py-1.5">
                    <i className="ph-duotone ph-map-pin mt-0.5 text-base text-muted" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-muted">
                        Địa chỉ
                      </p>
                      <p className="line-clamp-2 text-xs font-medium leading-relaxed text-ink">
                        {address}
                      </p>
                    </div>
                  </div>
                )}

                {!email && !phone && !address && (
                  <p className="py-2 text-xs text-muted">
                    Chưa có thông tin liên hệ
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="p-2">
                <button
                  onClick={handleProfile}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-muted transition-colors hover:bg-brand-soft hover:text-brand"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-subtle">
                    <i className="ph-duotone ph-user text-lg" />
                  </span>
                  <span>Thông tin cá nhân</span>
                  <i className="ph-bold ph-caret-right ml-auto text-xs text-muted" />
                </button>

                <button
                  onClick={() => {
                    setProfileOpen(false);
                    toast.info("Tính năng cài đặt đang được phát triển");
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-muted transition-colors hover:bg-surface-subtle hover:text-ink"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-subtle">
                    <i className="ph-duotone ph-gear text-lg" />
                  </span>
                  <span>Cài đặt</span>
                </button>

                <div className="my-1.5 border-t border-line" />

                <button
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-danger transition-colors hover:bg-danger-soft"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-danger-soft">
                    <i className="ph-duotone ph-sign-out text-lg" />
                  </span>
                  <span>Đăng xuất</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
