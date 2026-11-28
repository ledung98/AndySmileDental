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
    <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between border-b border-neutral-200/60 bg-surface-raised px-4 shadow-xs dark:border-neutral-800 md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        {/* Nút mở menu điều hướng trên màn hình hẹp, sidebar đã trượt ra ngoài nên cần nút này */}
        {onOpenSidebar && (
          <button
            type="button"
            onClick={onOpenSidebar}
            className="btn-icon h-11 w-11 shrink-0 md:hidden"
            aria-label="Mở menu điều hướng"
          >
            <i className="ph-bold ph-list text-xl" aria-hidden="true" />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-base font-bold tracking-tight text-neutral-900 dark:text-white sm:text-lg">
            AndySmile Dental Clinic
          </h1>
          <p className="hidden text-[11px] font-medium text-neutral-400 dark:text-neutral-500 sm:block">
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

        <div className="hidden h-7 w-px bg-neutral-200 dark:bg-neutral-700 sm:block" />

        {/* Profile dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => {
              setProfileOpen((prev) => !prev);
            }}
            className={`group flex items-center gap-2 rounded-xl border px-1.5 py-1.5 transition-all duration-200 ${
              profileOpen
                ? "border-dental-200 bg-dental-50 dark:border-dental-500/30 dark:bg-dental-500/10"
                : "border-transparent hover:border-dental-200/70 hover:bg-dental-50/60 dark:hover:border-dental-500/30 dark:hover:bg-dental-500/5"
            }`}
            aria-label="Thông tin tài khoản"
          >
            <div className="hidden text-right lg:block">
              <p className="max-w-35 truncate text-xs font-bold text-neutral-800 dark:text-neutral-200">
                {userName}
              </p>
              <p className="text-[10px] font-medium text-neutral-400 dark:text-neutral-500">
                {roleLabel}
              </p>
            </div>

            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={userName}
                className="h-8 w-8 rounded-xl border border-neutral-200 object-cover shadow-xs dark:border-neutral-700"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-dental-600 text-[11px] font-bold text-white shadow-xs dark:bg-dental-500">
                {getInitials(userName)}
              </div>
            )}

            <i
              className={`ph-bold ph-caret-down hidden text-xs text-neutral-400 transition-transform duration-200 sm:block ${
                profileOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-neutral-200 bg-surface-raised shadow-xl dark:border-neutral-700">
              {/* Profile header */}
              <div className="border-b border-neutral-100 bg-neutral-50/70 px-4 py-4 dark:border-neutral-800 dark:bg-neutral-800/40">
                <div className="flex items-center gap-3">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={userName}
                      className="h-11 w-11 rounded-xl border border-neutral-200 object-cover dark:border-neutral-700"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-dental-600 text-sm font-bold text-white dark:bg-dental-500">
                      {getInitials(userName)}
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-neutral-900 dark:text-white">
                      {userName}
                    </p>
                    <span className="mt-1 inline-flex rounded-md bg-dental-50 px-1.5 py-0.5 text-[10px] font-semibold text-dental-700 dark:bg-dental-500/10 dark:text-dental-400">
                      {roleLabel}
                    </span>
                  </div>
                </div>
              </div>

              {/* Thông tin liên hệ */}
              <div className="border-b border-neutral-100 px-4 py-3 dark:border-neutral-800">
                {email && (
                  <div className="flex items-start gap-3 py-1.5">
                    <i className="ph-duotone ph-envelope mt-0.5 text-base text-neutral-400" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-neutral-400">
                        Email
                      </p>
                      <p className="truncate text-xs font-medium text-neutral-700 dark:text-neutral-300">
                        {email}
                      </p>
                    </div>
                  </div>
                )}

                {phone && (
                  <div className="flex items-start gap-3 py-1.5">
                    <i className="ph-duotone ph-phone mt-0.5 text-base text-neutral-400" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-neutral-400">
                        Số điện thoại
                      </p>
                      <p className="truncate text-xs font-medium text-neutral-700 dark:text-neutral-300">
                        {phone}
                      </p>
                    </div>
                  </div>
                )}

                {address && (
                  <div className="flex items-start gap-3 py-1.5">
                    <i className="ph-duotone ph-map-pin mt-0.5 text-base text-neutral-400" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-neutral-400">
                        Địa chỉ
                      </p>
                      <p className="line-clamp-2 text-xs font-medium leading-relaxed text-neutral-700 dark:text-neutral-300">
                        {address}
                      </p>
                    </div>
                  </div>
                )}

                {!email && !phone && !address && (
                  <p className="py-2 text-xs text-neutral-400">
                    Chưa có thông tin liên hệ
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="p-2">
                <button
                  onClick={handleProfile}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-neutral-600 transition-colors hover:bg-dental-50 hover:text-dental-700 dark:text-neutral-300 dark:hover:bg-dental-500/10 dark:hover:text-dental-400"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-100 dark:bg-neutral-800">
                    <i className="ph-duotone ph-user text-lg" />
                  </span>
                  <span>Thông tin cá nhân</span>
                  <i className="ph-bold ph-caret-right ml-auto text-xs text-neutral-400" />
                </button>

                <button
                  onClick={() => {
                    setProfileOpen(false);
                    toast.info("Tính năng cài đặt đang được phát triển");
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-neutral-600 transition-colors hover:bg-neutral-50 hover:text-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-100 dark:bg-neutral-800">
                    <i className="ph-duotone ph-gear text-lg" />
                  </span>
                  <span>Cài đặt</span>
                </button>

                <div className="my-1.5 border-t border-neutral-100 dark:border-neutral-800" />

                <button
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 dark:bg-red-500/10">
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
