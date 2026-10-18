// Trang 404 — hiển thị khi người dùng truy cập URL không tồn tại trong hệ thống
import { useNavigate } from "react-router-dom";

export default function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 text-center"
      style={{ background: "var(--surface-0, #f9fafb)" }}
    >
      <div className="text-7xl mb-4">🦷</div>
      <h1 className="text-5xl font-medium text-neutral-800 mb-2">404</h1>
      <p className="text-lg text-neutral-600 mb-1">Trang không tìm thấy</p>
      <p className="text-sm text-neutral-400 mb-8">
        Địa chỉ bạn truy cập không tồn tại hoặc đã bị di chuyển.
      </p>
      <button
        className="btn btn-primary px-6"
        onClick={() => navigate("/")}
      >
        Về trang chủ
      </button>
    </div>
  );
}
