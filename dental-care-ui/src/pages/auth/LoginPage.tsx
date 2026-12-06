// Component trang đăng nhập và đăng ký người dùng.
import { useId, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { login, register, googleLogin } from "../../api/authApi";
import { GoogleLogin } from "@react-oauth/google";
import type { CredentialResponse } from "@react-oauth/google";
import { getErrorMessage } from "../../utils/errorUtils";
import useAuthStore from "../../store/authStore";
import logo from "../../assets/logo.png";

const BG_IMAGE =
  "https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=1200&q=80";

type Tab = "login" | "register";

// Lỗi nhập liệu hiện ngay dưới ô (id `${id}-error`, input trỏ tới qua aria-describedby); toast chỉ dùng cho lỗi máy chủ
const Field = ({
  id,
  label,
  icon,
  error,
  children,
}: {
  id: string;
  label: string;
  icon?: string;
  error?: string;
  children: React.ReactNode;
}) => (
  <div className="flex flex-col gap-1.5">
    <label htmlFor={id} className="text-sm font-medium text-ink leading-none">
      {label}
    </label>
    <div className="relative">
      {icon && (
        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
          <i className={`ph-duotone ${icon} text-dental-400 text-base`}></i>
        </span>
      )}
      {children}
    </div>
    {error && (
      <p id={`${id}-error`} className="flex items-center gap-1 text-[13px] text-danger">
        <i className="ph-bold ph-warning-circle" aria-hidden="true" />
        {error}
      </p>
    )}
  </div>
);

const inputCls = (hasIcon = false, invalid = false) =>
  "bg-surface-raised border text-ink text-sm rounded-xl " +
  (invalid ? "border-danger focus:ring-4 focus:ring-danger/15 " : "border-line focus:ring-4 focus:ring-brand/15 focus:border-brand ") +
  "block w-full h-12 placeholder:text-placeholder outline-none transition-all shadow-xs " +
  (hasIcon ? "pl-10 pr-4" : "px-4");

type FieldKey = "identifier" | "password" | "phone" | "email" | "regPassword" | "confirm";

// Câu báo lỗi chỉ cách sửa, không trách người dùng; trả về undefined khi hợp lệ
function validateField(
  key: FieldKey,
  login: { identifier: string; password: string },
  reg: { phoneNumber: string; email: string; password: string; confirmPassword: string },
): string | undefined {
  switch (key) {
    case "identifier":
      return login.identifier.trim() ? undefined : "Nhập số điện thoại hoặc email đã đăng ký";
    case "password":
      return login.password ? undefined : "Nhập mật khẩu";
    case "phone":
      return reg.phoneNumber.trim() ? undefined : "Nhập số điện thoại";
    case "email":
      if (!reg.email.trim()) return "Nhập email để nhận mã OTP";
      return /^\S+@\S+\.\S+$/.test(reg.email.trim()) ? undefined : "Nhập email dạng ten@gmail.com";
    case "regPassword":
      return reg.password.length >= 8 ? undefined : "Nhập mật khẩu từ 8 ký tự trở lên";
    case "confirm":
      if (!reg.confirmPassword) return "Nhập lại mật khẩu";
      return reg.confirmPassword === reg.password ? undefined : "Nhập lại đúng mật khẩu ở ô trên";
  }
}

export default function LoginPage() {
  const navigate = useNavigate();
  // Tiền tố id duy nhất để label gắn đúng input, không trùng giữa hai tab
  const uid = useId();
  const setAuth = useAuthStore((s) => s.setAuth);
  // Tab đọc từ query ?tab=register để link từ header và từ form dẫn thẳng tới tab đăng ký
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: Tab = searchParams.get("tab") === "register" ? "register" : "login";
  // Tạo bộ tham số URL cho tab đã chọn, giữ nguyên các tham số khác (ví dụ tham số quay lại)
  const buildTabParams = (t: Tab) => {
    const next = new URLSearchParams(searchParams);
    if (t === "register") next.set("tab", "register");
    else next.delete("tab");
    return next;
  };
  const tabSearch = (t: Tab) => {
    const q = buildTabParams(t).toString();
    return q ? `?${q}` : "";
  };
  const setTab = (t: Tab) => setSearchParams(buildTabParams(t));
  const switchTab: Tab = tab === "login" ? "register" : "login";
  const [submitting, setSubmitting] = useState(false);
  const [loginForm, setLoginForm] = useState({ identifier: "", password: "" });
  const [registerForm, setRegisterForm] = useState({
    phoneNumber: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  // Lỗi từng ô: chỉ báo sau khi rời ô lần đầu hoặc khi bấm nút, xoá ngay khi người dùng gõ lại
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const fieldId: Record<FieldKey, string> = {
    identifier: `${uid}-login-identifier`,
    password: `${uid}-login-password`,
    phone: `${uid}-reg-phone`,
    email: `${uid}-reg-email`,
    regPassword: `${uid}-reg-password`,
    confirm: `${uid}-reg-confirm`,
  };
  const checkField = (key: FieldKey) =>
    setErrors((prev) => ({ ...prev, [key]: validateField(key, loginForm, registerForm) }));
  const clearError = (key: FieldKey) =>
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  // Kiểm tra cả form khi bấm nút; có lỗi thì đưa con trỏ tới ô sai đầu tiên
  const validateAll = (keys: FieldKey[]) => {
    const next: Partial<Record<FieldKey, string>> = {};
    keys.forEach((k) => { next[k] = validateField(k, loginForm, registerForm); });
    setErrors((prev) => ({ ...prev, ...next }));
    const first = keys.find((k) => next[k]);
    if (first) document.getElementById(fieldId[first])?.focus();
    return !first;
  };
  // Thuộc tính chung cho input: rời ô thì kiểm tra, gõ lại thì xoá lỗi, gắn aria cho trình đọc màn hình
  const fieldProps = (key: FieldKey) => ({
    onBlur: () => checkField(key),
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": errors[key] ? `${fieldId[key]}-error` : undefined,
    className: inputCls(true, !!errors[key]),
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
      const role = roles[0] as "ADMIN" | "DOCTOR" | "PATIENT" | "RECEPTIONIST";
      setAuth(accountId, role);
      toast.success("Đăng nhập Google thành công", { duration: 2000 });
      // Backend chỉ cho tài khoản bệnh nhân đăng nhập bằng Google
      if (profileIncomplete) navigate("/complete-profile");
      else navigate("/");
    } catch (err) {
      toast.error(getErrorMessage(err, "Đăng nhập Google thất bại"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async () => {
    if (!validateAll(["identifier", "password"])) return;
    setSubmitting(true);
    try {
      const res = await login({ identifier: loginForm.identifier, password: loginForm.password });
      const { accountId, roles } = res.data.data;
      const role = roles[0] as "ADMIN" | "DOCTOR" | "PATIENT" | "RECEPTIONIST";
      setAuth(accountId, role);
      toast.success("Đăng nhập thành công", { duration: 2000 });
      if (role === "ADMIN") navigate("/admin/dashboard");
      else if (role === "DOCTOR") navigate("/doctor/dashboard");
      else if (role === "RECEPTIONIST") navigate("/receptionist/checkin");
      else navigate("/");
    } catch (err) {
      toast.error(getErrorMessage(err, "Sai thông tin đăng nhập"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async () => {
    if (!validateAll(["phone", "email", "regPassword", "confirm"])) return;
    setSubmitting(true);
    try {
      await register({ phoneNumber: registerForm.phoneNumber, email: registerForm.email, password: registerForm.password });
      toast.success("Đã gửi OTP về email");
      navigate("/register/verify", { state: { phoneNumber: registerForm.phoneNumber } });
    } catch (err) {
      toast.error(getErrorMessage(err, "Đăng ký thất bại"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex overflow-hidden bg-surface-raised font-sans antialiased">
      {/* ── PANEL ẢNH (trái) ── */}
      <div
        className="hidden lg:block relative overflow-hidden w-1/2 shrink-0"
        style={{
          backgroundImage: `url(${BG_IMAGE})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="absolute inset-0 bg-dental-950/30" />
        <div className="absolute inset-0 bg-linear-to-t from-dental-950/90 via-dental-900/40 to-transparent" />

        {/* Góc vát mép phải — nối với form */}
        <div
          className="absolute top-0 h-full w-16 bg-surface-raised"
          style={{ clipPath: "polygon(100% 0, 100% 100%, 0% 100%)", right: "-1px" }}
        />

        <div className="absolute bottom-14 left-12 right-16 z-10">
          <h2 className="text-white text-4xl font-semibold leading-tight tracking-tight">
            Chăm sóc nụ cười<br />của bạn mỗi ngày.
          </h2>
          <p className="text-white/90 mt-3 text-sm leading-relaxed max-w-sm">
            Đặt lịch khám, theo dõi hồ sơ điều trị và kết nối với bác sĩ chuyên nghiệp.
          </p>
          <ul className="mt-6 space-y-2.5">
            {[
              { icon: "ph-certificate",    text: "Bác sĩ có chứng chỉ hành nghề" },
              { icon: "ph-calendar-check", text: "Đặt lịch online trong vài bước" },
              { icon: "ph-shield-check",   text: "Chi phí minh bạch, không phát sinh" },
            ].map((item) => (
              <li key={item.text} className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                  <i className={`ph-duotone ${item.icon} text-dental-200 text-sm`}></i>
                </div>
                <span className="text-sm text-white">{item.text}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* ── PANEL FORM (phải) ── */}
      <div className="flex flex-col items-center justify-center overflow-y-auto bg-surface-raised min-h-screen w-full lg:w-1/2 shrink-0">
        <div className="w-full max-w-sm flex flex-col items-center py-12 px-6">
          <img src={logo} alt="AndySmile Dental" className="w-26 h-26 object-contain" />
          <span className="mt-3 badge badge-success text-xs">Phòng khám nha khoa</span>

          <h1 className="text-2xl font-semibold text-ink mt-4 text-center tracking-tight">
            {tab === "login" ? "Chào mừng trở lại" : "Tạo tài khoản"}
          </h1>
          <p className="text-sm text-muted mt-1 text-center">
            {tab === "login"
              ? "Đăng nhập để tiếp tục sử dụng dịch vụ"
              : "Điền thông tin để đăng ký tài khoản mới"}
          </p>

          {/* Card form */}
          <div className="w-full mt-7 bg-brand-soft rounded-2xl border border-brand/15 px-7 py-8 shadow-[0_4px_24px_rgba(0,0,0,0.06)]">
            {/* Tab switcher */}
            <div className="flex p-1 bg-surface-raised rounded-xl mb-7 border border-brand/15">
              {(["login", "register"] as Tab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`flex-1 h-9 text-sm font-medium rounded-lg transition-all duration-200 ${
                    tab === t
                      ? "bg-brand text-on-brand shadow-sm"
                      : "text-muted hover:text-brand"
                  }`}
                >
                  {t === "login" ? "Đăng nhập" : "Đăng ký"}
                </button>
              ))}
            </div>

            <div
              className="overflow-hidden transition-all duration-300 ease-in-out"
              style={{ minHeight: tab === "login" ? "220px" : "340px" }}
            >
              {/* FORM ĐĂNG NHẬP */}
              {tab === "login" && (
                <form noValidate className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); handleLogin(); }}>
                  <Field error={errors.identifier} id={`${uid}-login-identifier`} label="Số điện thoại hoặc email" icon="ph-user">
                    <input
                      id={`${uid}-login-identifier`}
                      type="text"
                      autoComplete="username"
                      placeholder="0356761818 hoặc email@gmail.com"
                      value={loginForm.identifier}
                      onChange={(e) => { setLoginForm({ ...loginForm, identifier: e.target.value }); clearError("identifier"); }}
                      {...fieldProps("identifier")}
                    />
                  </Field>
                  <Field error={errors.password} id={`${uid}-login-password`} label="Mật khẩu" icon="ph-lock-key">
                    <input
                      id={`${uid}-login-password`}
                      type="password"
                      autoComplete="current-password"
                      placeholder="Nhập mật khẩu"
                      value={loginForm.password}
                      onChange={(e) => { setLoginForm({ ...loginForm, password: e.target.value }); clearError("password"); }}
                      {...fieldProps("password")}
                    />
                  </Field>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-12 rounded-xl bg-brand hover:bg-brand-hover hover:-translate-y-0.5 hover:shadow-md hover:shadow-dental-700/20 disabled:opacity-60 disabled:translate-y-0 disabled:shadow-none text-on-brand text-sm font-semibold transition-all duration-200 active:scale-[0.99] mt-1"
                  >
                    {submitting ? "Đang đăng nhập..." : "Đăng nhập"}
                  </button>

                  <div className="flex items-center gap-3 my-1">
                    <div className="flex-1 h-px bg-line" />
                    <span className="text-xs text-muted">hoặc</span>
                    <div className="flex-1 h-px bg-line" />
                  </div>

                  {/* Nút chính thức của Google Sign-In, trả về ID token qua credential */}
                  <div
                    className={`flex justify-center ${submitting ? "pointer-events-none opacity-60" : ""}`}
                  >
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
              )}

              {/* FORM ĐĂNG KÝ */}
              {tab === "register" && (
                <form noValidate className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); handleRegister(); }}>
                  <Field error={errors.phone} id={`${uid}-reg-phone`} label="Số điện thoại" icon="ph-phone">
                    <input
                      id={`${uid}-reg-phone`}
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="0356761818"
                      value={registerForm.phoneNumber}
                      onChange={(e) => { setRegisterForm({ ...registerForm, phoneNumber: e.target.value }); clearError("phone"); }}
                      {...fieldProps("phone")}
                    />
                  </Field>
                  <Field error={errors.email} id={`${uid}-reg-email`} label="Email" icon="ph-envelope-simple">
                    <input
                      id={`${uid}-reg-email`}
                      type="email"
                      autoComplete="email"
                      placeholder="email@gmail.com"
                      value={registerForm.email}
                      onChange={(e) => { setRegisterForm({ ...registerForm, email: e.target.value }); clearError("email"); }}
                      {...fieldProps("email")}
                    />
                  </Field>
                  <Field error={errors.regPassword} id={`${uid}-reg-password`} label="Mật khẩu" icon="ph-lock-key">
                    <input
                      id={`${uid}-reg-password`}
                      type="password"
                      autoComplete="new-password"
                      placeholder="Ít nhất 8 ký tự"
                      value={registerForm.password}
                      onChange={(e) => { setRegisterForm({ ...registerForm, password: e.target.value }); clearError("regPassword"); }}
                      {...fieldProps("regPassword")}
                    />
                  </Field>
                  <Field error={errors.confirm} id={`${uid}-reg-confirm`} label="Xác nhận mật khẩu" icon="ph-lock-key-open">
                    <input
                      id={`${uid}-reg-confirm`}
                      type="password"
                      autoComplete="new-password"
                      placeholder="Nhập lại mật khẩu"
                      value={registerForm.confirmPassword}
                      onChange={(e) => { setRegisterForm({ ...registerForm, confirmPassword: e.target.value }); clearError("confirm"); }}
                      {...fieldProps("confirm")}
                    />
                  </Field>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-12 rounded-xl bg-brand hover:bg-brand-hover hover:-translate-y-0.5 hover:shadow-md hover:shadow-dental-700/20 disabled:opacity-60 disabled:translate-y-0 disabled:shadow-none text-on-brand text-sm font-semibold transition-all duration-200 active:scale-[0.99] mt-1"
                  >
                    {submitting ? "Đang xử lý..." : "Tạo tài khoản"}
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Link chuyển qua lại giữa đăng nhập và đăng ký */}
          <p className="mt-6 text-center text-sm text-muted">
            {tab === "login" ? "Chưa có tài khoản? " : "Đã có tài khoản? "}
            <Link
              to={{ pathname: "/login", search: tabSearch(switchTab) }}
              className="font-semibold text-brand hover:text-brand transition-colors"
            >
              {tab === "login" ? "Đăng ký" : "Đăng nhập"}
            </Link>
          </p>

          <div className="mt-6 flex flex-col items-center gap-2">
            <button
              onClick={() => navigate("/")}
              className="text-xs text-brand hover:text-brand transition-colors flex items-center gap-1"
            >
              <i className="ph-bold ph-arrow-left text-xs"></i>
              Quay về trang chủ
            </button>
            <p className="text-xs text-placeholder">
              © {new Date().getFullYear()} AndySmile Dental. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
