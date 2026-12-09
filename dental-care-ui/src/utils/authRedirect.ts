// Tiện ích tham số quay lại (?redirect=) cho các trang đăng nhập và đăng ký.

export type AuthRole = "ADMIN" | "DOCTOR" | "PATIENT" | "RECEPTIONIST";

// Trang đích mặc định sau khi đăng nhập, theo role
export const ROLE_HOME: Record<AuthRole, string> = {
  ADMIN: "/admin/dashboard",
  DOCTOR: "/doctor/dashboard",
  RECEPTIONIST: "/receptionist/checkin",
  PATIENT: "/",
};

// Chỉ nhận đường dẫn nội bộ của app. Chặn "//host", "/\host", ký tự điều khiển
// và chính các trang xác thực để không tạo vòng lặp hoặc chuyển hướng ra ngoài.
export function getSafeRedirect(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(raw)) return null;
  if (/^\/(login|register)(\/|\?|#|$)/.test(raw)) return null;
  return raw;
}

// Ghép đường dẫn xác thực với tham số quay lại (nếu hợp lệ)
export function withRedirect(path: string, redirect: string | null | undefined): string {
  const safe = getSafeRedirect(redirect);
  return safe ? `${path}?redirect=${encodeURIComponent(safe)}` : path;
}
