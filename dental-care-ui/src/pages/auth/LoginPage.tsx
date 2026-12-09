// Trang đăng nhập. Đăng ký nằm ở trang riêng /register.
import { useId, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { login, googleLogin } from "../../api/authApi";
import { GoogleLogin } from "@react-oauth/google";
import type { CredentialResponse } from "@react-oauth/google";
import { getErrorMessage } from "../../utils/errorUtils";
import useAuthStore from "../../store/authStore";
import AuthShell from "../../components/auth/AuthShell";
import { AuthField, authInputCls, authSubmitCls } from "../../components/auth/AuthField";
import { ROLE_HOME, getSafeRedirect, withRedirect, type AuthRole } from "../../utils/authRedirect";

type FieldKey = "identifier" | "password";

// Câu báo lỗi chỉ cách sửa, không trách người dùng; trả về undefined khi hợp lệ
function validateField(key: FieldKey, form: { identifier: string; password: string }): string | undefined {
  if (key === "identifier") {
    return form.identifier.trim() ? undefined : "Nhập số điện thoại hoặc email đã đăng ký";
  }
  return form.password ? undefined : "Nhập mật khẩu";
}

export default function LoginPage() {
  const navigate = useNavigate();
  const uid = useId();
  const setAuth = useAuthStore((s) => s.setAuth);
  // Trang cần quay lại sau khi đăng nhập (do ProtectedRoute hoặc phiên hết hạn truyền sang)
  const [searchParams] = useSearchParams();
  const redirect = getSafeRedirect(searchParams.get("redirect"));

  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ identifier: "", password: "" });
  // Lỗi từng ô: chỉ báo sau khi rời ô lần đầu hoặc khi bấm nút, xoá ngay khi người dùng gõ lại
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const fieldId: Record<FieldKey, string> = {
    identifier: `${uid}-login-identifier`,
    password: `${uid}-login-password`,
  };
  const checkField = (key: FieldKey) =>
    setErrors((prev) => ({ ...prev, [key]: validateField(key, form) }));
  const clearError = (key: FieldKey) =>
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  // Kiểm tra cả form khi bấm nút; có lỗi thì đưa con trỏ tới ô sai đầu tiên
  const validateAll = () => {
    const keys: FieldKey[] = ["identifier", "password"];
    const next: Partial<Record<FieldKey, string>> = {};
    keys.forEach((k) => { next[k] = validateField(k, form); });
    setErrors(next);
    const first = keys.find((k) => next[k]);
    if (first) document.getElementById(fieldId[first])?.focus();
    return !first;
  };
  // Thuộc tính chung cho input: rời ô thì kiểm tra, gắn aria cho trình đọc màn hình
  const fieldProps = (key: FieldKey) => ({
    onBlur: () => checkField(key),
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": errors[key] ? `${fieldId[key]}-error` : undefined,
    className: authInputCls(true, !!errors[key]),
  });

  // Nhận ID token (credential) từ nút Google Sign-In và gửi lên Backend để xác minh.
  // Không dùng access_token: Backend cần ID token để kiểm tra token được cấp cho đúng client của hệ thống.
  const handleGoogleCredential = async (credentialResponse: CredentialResponse) => {
    const idToken = credentialResponse.credential;
    if (!idToken) {
      toast.error("Không nhận được thông tin đăng nhập từ Google, vui lòng thử lại");
      return;
    }
    setSubmitting(true);
    try {
      const res = await googleLogin({ idToken });
      const { accountId, roles, profileIncomplete } = res.data.data;
      const role = roles[0] as AuthRole;
      setAuth(accountId, role);
      toast.success("Đăng nhập Google thành công", { duration: 2000 });
      // Backend chỉ cho tài khoản bệnh nhân đăng nhập bằng Google
      if (profileIncomplete) navigate("/complete-profile");
      else navigate(redirect ?? "/");
    } catch (err) {
      toast.error(getErrorMessage(err, "Đăng nhập Google thất bại"));
    } finally {
      setSubmitting(false);
    }
  };

  // Đăng nhập bằng số điện thoại hoặc email, xong thì về trang cần quay lại hoặc trang chủ theo role
  const handleLogin = async () => {
    if (!validateAll()) return;
    setSubmitting(true);
    try {
      const res = await login({ identifier: form.identifier, password: form.password });
      const { accountId, roles } = res.data.data;
      const role = roles[0] as AuthRole;
      setAuth(accountId, role);
      toast.success("Đăng nhập thành công", { duration: 2000 });
      navigate(redirect ?? ROLE_HOME[role]);
    } catch (err) {
      toast.error(getErrorMessage(err, "Sai thông tin đăng nhập"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Chào mừng trở lại"
      subtitle="Đăng nhập để tiếp tục sử dụng dịch vụ"
      footer={
        <>
          Chưa có tài khoản?{" "}
          <Link
            to={withRedirect("/register", redirect)}
            className="font-semibold text-brand hover:text-brand transition-colors"
          >
            Đăng ký
          </Link>
        </>
      }
    >
      <form noValidate className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); handleLogin(); }}>
        <AuthField error={errors.identifier} id={fieldId.identifier} label="Số điện thoại hoặc email" icon="ph-user">
          <input
            id={fieldId.identifier}
            type="text"
            autoComplete="username"
            placeholder="0356761818 hoặc email@gmail.com"
            value={form.identifier}
            onChange={(e) => { setForm({ ...form, identifier: e.target.value }); clearError("identifier"); }}
            {...fieldProps("identifier")}
          />
        </AuthField>
        <AuthField error={errors.password} id={fieldId.password} label="Mật khẩu" icon="ph-lock-key">
          <input
            id={fieldId.password}
            type="password"
            autoComplete="current-password"
            placeholder="Nhập mật khẩu"
            value={form.password}
            onChange={(e) => { setForm({ ...form, password: e.target.value }); clearError("password"); }}
            {...fieldProps("password")}
          />
        </AuthField>
        <button type="submit" disabled={submitting} className={authSubmitCls}>
          {submitting ? "Đang đăng nhập..." : "Đăng nhập"}
        </button>

        <div className="flex items-center gap-3 my-1">
          <div className="flex-1 h-px bg-line" />
          <span className="text-xs text-muted">hoặc</span>
          <div className="flex-1 h-px bg-line" />
        </div>

        {/* Nút chính thức của Google Sign-In, trả về ID token qua credential */}
        <div className={`flex justify-center ${submitting ? "pointer-events-none opacity-60" : ""}`}>
          <GoogleLogin
            onSuccess={handleGoogleCredential}
            onError={() => {
              toast.error("Không thể kết nối với Google, vui lòng thử lại");
            }}
            text="signin_with"
            shape="rectangular"
            size="large"
            width="300"
          />
        </div>
      </form>
    </AuthShell>
  );
}
