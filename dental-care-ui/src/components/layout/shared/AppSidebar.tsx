// Component sidebar dùng chung cho tất cả layout (Admin, Doctor, Patient, Receptionist)
// Mỗi layout chỉ cần truyền navGroups và thông tin người dùng — không tự viết sidebar riêng
import { useEffect } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import useAuthStore from "../../../store/authStore";

export interface NavItem {
  path: string;
  label: string;
  // Tên icon phosphor-duotone, ví dụ "ph-calendar-check"
  icon: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

interface AppSidebarProps {
  // Danh sách nhóm điều hướng của role tương ứng
  navGroups: NavGroup[];
  // Tên hiển thị của người dùng đang đăng nhập
  userName: string;
  // Nhãn role hiển thị dưới tên, ví dụ "Quản trị viên", "Bác sĩ"
  roleLabel: string;
  // Callback đóng sidebar khi click nav item trên mobile
  onClose: () => void;
  // Trạng thái mở/đóng sidebar trên mobile
  open: boolean;
  // Trạng thái thu gọn sidebar trên desktop — controlled từ bên ngoài để layout điều chỉnh padding
  collapsed: boolean;
  onCollapsedChange: (v: boolean) => void;
}

export default function AppSidebar({
  navGroups,
  onClose,
  open,
  collapsed: collapsedProp,
  onCollapsedChange,
}: AppSidebarProps) {
  // Khi mở dạng drawer trên mobile luôn hiện đầy đủ nhãn, chỉ thu gọn trên desktop
  const collapsed = collapsedProp && !open;
  const navigate = useNavigate();
  const { clearAuth } = useAuthStore();

  // Khi sidebar mobile đang mở, bấm Esc để đóng
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  function handleLogout() {
    clearAuth();
    toast.success("Đã đăng xuất tài khoản");
    navigate("/login");
  }

  return (
    <>
      {/* Nền mờ mobile — click để đóng sidebar */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden"
          onClick={onClose}
        />
      )}

      <aside
        style={{ width: collapsed ? "4rem" : "16rem" }}
        className={`
          fixed top-0 bottom-0 left-0 z-50 flex h-full flex-col
          bg-surface-raised
          border-r border-neutral-200/60 dark:border-neutral-800 shadow-xs
          transition-[width,transform] duration-300 ease-in-out shrink-0 overflow-hidden
          ${open ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
        `}
      >
        {/* Khu vực logo + nút thu gọn */}
        <div className="border-b border-neutral-100 dark:border-neutral-800 shrink-0">
          {collapsed ? (
            /* Collapsed: chỉ hiện nút 3 gạch căn giữa */
            <div className="flex items-center justify-center py-4">
              <button
                onClick={() => onCollapsedChange(false)}
                className="btn-icon hidden md:flex w-8 h-8"
              >
                <i className="ph-bold ph-list text-lg" />
              </button>
            </div>
          ) : (
            /* Expanded: logo + text + nút thu gọn */
            <div className="flex items-center gap-3 px-6 py-5">
              <div
                className="w-9 h-9 rounded-xl bg-dental-600 dark:bg-dental-500 flex items-center justify-center shrink-0 cursor-pointer"
                onClick={() => navigate("/")}
              >
                <i className="ph-bold ph-heart-beat text-white text-base" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-neutral-900 dark:text-white tracking-tight whitespace-nowrap">
                  AndySmile<span className="text-dental-500">.</span>
                </p>
                <p className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500 whitespace-nowrap">
                  Nha khoa Andy Smile
                </p>
              </div>
              <button
                onClick={() => onCollapsedChange(true)}
                className="btn-icon hidden md:flex w-8 h-8 ml-auto shrink-0"
              >
                <i className="ph-bold ph-list text-lg" />
              </button>
            </div>
          )}
        </div>

        {/* Menu điều hướng */}
        <nav
          className={`flex-1 overflow-y-auto overflow-x-visible py-5 space-y-5 transition-all duration-300 ${
            collapsed ? "px-2" : "px-4"
          }`}
        >
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1.5">
              {collapsed ? (
                <div className="mx-2 border-t border-neutral-100 dark:border-neutral-800" />
              ) : (
                <p className="px-3 text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest">
                  {group.label}
                </p>
              )}
              <div className="space-y-1">
                {group.items.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `relative flex items-center rounded-xl text-[14.5px] font-medium border
                       transition-all duration-200 ease-out group/nav
                       ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3.5 py-2.5"}
                       ${
                         isActive
                           ? "bg-dental-50 text-dental-700 border-dental-200/70 dark:bg-dental-500/10 dark:text-dental-400 dark:border-dental-500/20 font-semibold shadow-xs"
                           : "text-neutral-500 dark:text-neutral-400 border-transparent hover:border-dental-200/60 dark:hover:border-dental-500/20 hover:bg-dental-50/60 dark:hover:bg-dental-500/5 hover:text-dental-700 dark:hover:text-dental-300"
                       }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <i
                          className={`ph-duotone ${item.icon} text-xl shrink-0 transition-transform duration-200 group-hover/nav:scale-110 ${
                            isActive
                              ? "text-dental-600 dark:text-dental-400"
                              : "text-neutral-400 dark:text-neutral-500 group-hover/nav:text-dental-500 dark:group-hover/nav:text-dental-400"
                          }`}
                        />
                        <span
                          className={`whitespace-nowrap overflow-hidden transition-all duration-300 ${
                            collapsed ? "w-0 opacity-0" : "w-auto opacity-100"
                          }`}
                        >
                          {item.label}
                        </span>

                        {/* Tooltip hiện bên phải khi collapsed */}
                        {collapsed && (
                          <span className="pointer-events-none fixed left-16 z-9999 whitespace-nowrap rounded-lg bg-surface-raised border border-dental-200 dark:border-dental-500/30 px-3 py-1.5 text-xs font-medium text-dental-700 dark:text-dental-300 opacity-0 group-hover/nav:opacity-100 transition-opacity duration-150 shadow-lg">
                            {item.label}
                          </span>
                        )}

                        {/* Chấm active */}
                        {isActive && !collapsed && (
                          <span className="absolute right-3 w-1.5 h-1.5 rounded-full bg-dental-500 dark:bg-dental-400" />
                        )}
                        {isActive && collapsed && (
                          <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-dental-500 dark:bg-dental-400" />
                        )}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer: toggle dark mode + đăng xuất */}
        <div className="p-3 border-t border-neutral-100 dark:border-neutral-800 mt-auto bg-surface-raised space-y-1">
          {/* Nút về trang chủ */}
          <div className="relative group/home">
            <button
              onClick={() => navigate("/")}
              className={`btn-ghost w-full ${
                collapsed ? "justify-center px-0 py-2.5" : "gap-2 px-4 py-2.5"
              }`}
            >
              <i className="ph-bold ph-house text-lg" />
              <span
                className={`whitespace-nowrap overflow-hidden transition-all duration-300 ${
                  collapsed ? "w-0 opacity-0" : "w-auto opacity-100"
                }`}
              >
                Trang chủ
              </span>
            </button>

            {collapsed && (
              <span
                className="pointer-events-none fixed left-16 z-9999 whitespace-nowrap
        rounded-lg bg-surface-raised
        border border-neutral-200 dark:border-neutral-700
        px-3 py-1.5 text-xs font-medium
        text-neutral-600 dark:text-neutral-300
        opacity-0 group-hover/home:opacity-100
        transition-opacity duration-150 shadow-lg"
              >
                Trang chủ
              </span>
            )}
          </div>

          {/* Nút đăng xuất */}
          <div className="relative group/logout">
            <button
              onClick={handleLogout}
              className={`flex w-full items-center rounded-xl text-sm font-bold
                text-red-600 dark:text-red-400
                hover:bg-red-50 dark:hover:bg-red-500/10
                active:scale-[0.98]
                transition-all duration-200 cursor-pointer
                ${collapsed ? "justify-center px-0 py-3" : "gap-2 px-4 py-3"}`}
            >
              <i className="ph-duotone ph-sign-out text-lg" />
              <span
                className={`whitespace-nowrap overflow-hidden transition-all duration-300 ${
                  collapsed ? "w-0 opacity-0" : "w-auto opacity-100"
                }`}
              >
                Đăng xuất tài khoản
              </span>
            </button>
            {collapsed && (
              <span className="pointer-events-none fixed left-16 z-9999 whitespace-nowrap rounded-lg bg-surface-raised border border-red-200 dark:border-red-500/30 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 opacity-0 group-hover/logout:opacity-100 transition-opacity duration-150 shadow-lg">
                Đăng xuất tài khoản
              </span>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
