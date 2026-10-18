// Wrapper tạo hiệu ứng fade-in mỗi khi chuyển route
// Không dùng key={pathname} để tránh unmount/mount gây giật trắng nền.
// Thay vào đó dùng useRef để reset animation class qua requestAnimationFrame.
import { useEffect, useRef } from "react";
import { useLocation, Outlet } from "react-router-dom";

export default function PageTransition() {
  const { pathname } = useLocation();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Xóa class animation rồi thêm lại ở frame tiếp theo để browser re-trigger
    el.classList.remove("animate-pageIn");
    const id = requestAnimationFrame(() => {
      el.classList.add("animate-pageIn");
    });

    return () => cancelAnimationFrame(id);
  }, [pathname]);

  return (
    <div ref={ref} className="animate-pageIn h-full">
      <Outlet />
    </div>
  );
}
