// Lấy theme trang chủ do Admin chọn từ store dùng chung (tải một lần cho cả phiên).
// Chưa tải xong hoặc lỗi mạng thì dùng giao diện mặc định, trang chủ không bao giờ bị chặn vì theme.
import { useEffect } from "react";
import { DEFAULT_LANDING_THEME, useLandingThemeStore } from "../../../../store/landingThemeStore";
import type { LandingTheme } from "../../../../types/landingTheme";

export { DEFAULT_LANDING_THEME };

export function useLandingTheme(): LandingTheme {
  const theme = useLandingThemeStore((s) => s.theme);
  const load = useLandingThemeStore((s) => s.load);
  useEffect(() => { load(); }, [load]);
  return theme;
}
