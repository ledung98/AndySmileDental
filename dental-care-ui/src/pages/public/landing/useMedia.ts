// Theo dõi một media query, cập nhật khi người dùng xoay máy hoặc đổi cài đặt giảm chuyển động
import { useSyncExternalStore } from "react";

export function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

// Trang chủ v3 luôn chạy hiệu ứng, kể cả khi Windows hoặc macOS bật "giảm chuyển động":
// chủ dự án yêu cầu ngày 06/12/2026 vì máy bật sẵn cài đặt này làm trái tim, tiêu đề và phim đứng im.
// Người xem vẫn dừng được: rê chuột vào quỹ đạo, rê vào bảng giờ, nút tạm dừng của phim.
export const useReducedMotion = () => false;
// Màn hẹp dùng bố cục rút gọn cho bảng giờ và quỹ đạo
export const useNarrow = () => useMedia("(max-width: 639.98px)");
