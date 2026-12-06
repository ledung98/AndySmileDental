// Gắn class "is-offscreen" cho từng section của trang chủ khi section nằm ngoài màn hình.
// CSS trong landingAnimations.css tạm dừng mọi animation CSS bên trong section đó,
// nên hiệu ứng lặp vẫn giữ nguyên khi người xem nhìn thấy, chỉ ngừng chạy khi khuất.
import { useEffect, type RefObject } from "react";

export function useOffscreenPause(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => e.target.classList.toggle("is-offscreen", !e.isIntersecting));
      },
      // Chừa 200px để hiệu ứng chạy lại trước khi section kịp lộ ra
      { rootMargin: "200px 0px" },
    );
    root.querySelectorAll("section").forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [rootRef]);
}
