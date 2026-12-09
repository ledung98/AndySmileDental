// Bao quanh trang đăng nhập và đăng ký: người đã đăng nhập sẽ được chuyển đi chỗ khác.
import { useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import useAuthStore from "../../store/authStore";
import { ROLE_HOME, getSafeRedirect } from "../../utils/authRedirect";

export default function GuestOnly({ children }: { children: React.ReactNode }) {
  const [searchParams] = useSearchParams();
  // Chỉ xét trạng thái lúc mở trang. Nếu theo dõi liên tục, đúng lúc đăng nhập thành công
  // guard này sẽ chen vào và tranh với lệnh chuyển trang của chính form.
  const [authedAtMount] = useState(() => useAuthStore.getState().isAuthenticated);

  if (authedAtMount) {
    const role = useAuthStore.getState().role;
    const target = getSafeRedirect(searchParams.get("redirect")) ?? (role ? ROLE_HOME[role] : "/");
    return <Navigate to={target} replace />;
  }
  return <>{children}</>;
}
