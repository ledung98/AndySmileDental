// Cổng vào của route /login: giữ link cũ /login?tab=register còn dùng được bằng cách chuyển sang /register.
import { Navigate, useSearchParams } from "react-router-dom";
import LoginPage from "../../pages/auth/LoginPage";
import GuestOnly from "./GuestOnly";

export default function LoginEntry() {
  const [searchParams] = useSearchParams();

  if (searchParams.get("tab") === "register") {
    // Bỏ tham số tab, giữ các tham số còn lại (ví dụ redirect)
    const rest = new URLSearchParams(searchParams);
    rest.delete("tab");
    const query = rest.toString();
    return <Navigate to={`/register${query ? `?${query}` : ""}`} replace />;
  }

  return (
    <GuestOnly>
      <LoginPage />
    </GuestOnly>
  );
}
