// Tiện ích dùng chung cho các trang bài viết nội bộ
import { useLocation } from "react-router-dom";
import useAuthStore from "../../store/authStore";
import type { Article } from "../../types/article";

// Đường dẫn gốc theo vai trò: trang dùng chung cho Admin và lễ tân
export function useArticleBasePath() {
  const { pathname } = useLocation();
  const role = useAuthStore((s) => s.role);
  const isAdmin = role === "ADMIN";
  const base = pathname.startsWith("/admin") ? "/admin" : "/receptionist";
  return { base, isAdmin };
}

// Bài đã đăng nhưng giờ đăng còn ở tương lai là bài hẹn giờ
export function isScheduled(article: Pick<Article, "status" | "publishedAt">) {
  return article.status === "PUBLISHED" && !!article.publishedAt && new Date(article.publishedAt) > new Date();
}

// Ngày giờ dạng dd/MM/yyyy HH:mm cho bảng và bảng điều khiển
export function formatDateTime(value?: string) {
  if (!value) return "";
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
