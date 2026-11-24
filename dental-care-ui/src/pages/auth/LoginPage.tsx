// Component trang đăng nhập và đăng ký người dùng.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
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

const Field = ({
  label,
  icon,
  children,
}: {
  label: string;
  icon?: string;
  children: React.ReactNode;
}) => (
  <div className="flex flex-col gap-1.5">
    <label className="text-sm font-medium text-neutral-700 leading-none">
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
  </div>
);

const inputCls = (hasIcon = false) =>
  "bg-white border border-neutral-200 text-neutral-800 text-sm rounded-xl " +
  "focus:ring-4 focus:ring-dental-100 focus:border-dental-400 " +
  "block w-full h-12 placeholder:text-neutral-300 outline-none transition-all shadow-xs " +
  (hasIcon ? "pl-10 pr-4" : "px-4");

export default function LoginPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [tab, setTab] = useState<Tab>("login");
  const [submitting, setSubmitting] = useState(false);
  const [loginForm, setLoginForm] = useState({ identifier: "", password: "" });
  const [registerForm, setRegisterForm] = useState({
    phoneNumber: "",
    email: "",
    password: "",
    confirmPassword: "",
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
    if (!loginForm.identifier || !loginForm.password) {
      toast.error("Vui lòng nhập đầy đủ thông tin");
      return;
    }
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
    if (!registerForm.phoneNumber || !registerForm.email || !registerForm.password) {
      toast.error("Vui lòng nhập đầy đủ thông tin");
      return;
    }
    if (registerForm.password.length < 8) {
      toast.error("Mật khẩu phải ít nhất 8 ký tự");
      return;
    }
    if (registerForm.password !== registerForm.confirmPassword) {
      toast.error("Mật khẩu xác nhận không khớp");
      return;
    }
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
    <div className="min-h-screen flex overflow-hidden bg-white font-sans antialiased">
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
          className="absolute top-0 h-full w-16 bg-white"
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
      <div className="flex flex-col items-center justify-center overflow-y-auto bg-white min-h-screen w-full lg:w-1/2 shrink-0">
        <div className="w-full max-w-sm flex flex-col items-center py-12 px-6">
          <img src={logo} alt="AndySmile Dental" className="w-26 h-26 object-contain" />
          <span className="mt-3 badge badge-success text-xs">Phòng khám nha khoa</span>

          <h1 className="text-2xl font-bold text-neutral-900 mt-4 text-center tracking-tight">
            {tab === "login" ? "Chào mừng trở lại" : "Tạo tài khoản"}
          </h1>
          <p className="text-sm text-neutral-400 mt-1 text-center">
            {tab === "login"
              ? "Đăng nhập để tiếp tục sử dụng dịch vụ"
              : "Điền thông tin để đăng ký tài khoản mới"}
          </p>

          {/* Card form */}
          <div className="w-full mt-7 bg-dental-50 rounded-2xl border border-dental-100 px-7 py-8 shadow-[0_4px_24px_rgba(0,0,0,0.06)]">
            {/* Tab switcher */}
            <div className="flex p-1 bg-white rounded-xl mb-7 border border-dental-100">
              {(["login", "register"] as Tab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`flex-1 h-9 text-sm font-medium rounded-lg transition-all duration-200 ${
                    tab === t
                      ? "bg-dental-600 text-white shadow-sm"
                      : "text-neutral-400 hover:text-dental-600"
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
                <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); handleLogin(); }}>
                  <Field label="Số điện thoại hoặc email" icon="ph-user">
                    <input
                      type="text"
                      placeholder="0356761818 hoặc email@gmail.com"
                      value={loginForm.identifier}
                      onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                      className={inputCls(true)}
                    />
                  </Field>
                  <Field label="Mật khẩu" icon="ph-lock-key">
                    <input
                      type="password"
                      placeholder="Nhập mật khẩu"
                      value={loginForm.password}
                      onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                      className={inputCls(true)}
                    />
                  </Field>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-12 rounded-xl bg-dental-600 hover:bg-dental-700 hover:-translate-y-0.5 hover:shadow-md hover:shadow-dental-700/20 disabled:opacity-60 disabled:translate-y-0 disabled:shadow-none text-white text-sm font-bold transition-all duration-200 active:scale-[0.99] mt-1"
                  >
                    {submitting ? "Đang đăng nhập..." : "Đăng nhập"}
                  </button>

                  <div className="flex items-center gap-3 my-1">
                    <div className="flex-1 h-px bg-neutral-200" />
                    <span className="text-xs text-neutral-400">hoặc</span>
                    <div className="flex-1 h-px bg-neutral-200" />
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
                <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); handleRegister(); }}>
                  <Field label="Số điện thoại" icon="ph-phone">
                    <input
                      type="tel"
                      placeholder="0356761818"
                      value={registerForm.phoneNumber}
                      onChange={(e) => setRegisterForm({ ...registerForm, phoneNumber: e.target.value })}
                      className={inputCls(true)}
                    />
                  </Field>
                  <Field label="Email" icon="ph-envelope-simple">
                    <input
                      type="email"
                      placeholder="email@gmail.com"
                      value={registerForm.email}
                      onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })}
                      className={inputCls(true)}
                    />
                  </Field>
                  <Field label="Mật khẩu" icon="ph-lock-key">
                    <input
                      type="password"
                      placeholder="Ít nhất 8 ký tự"
                      value={registerForm.password}
                      onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })}
                      className={inputCls(true)}
                    />
                  </Field>
                  <Field label="Xác nhận mật khẩu" icon="ph-lock-key-open">
                    <input
                      type="password"
                      placeholder="Nhập lại mật khẩu"
                      value={registerForm.confirmPassword}
                      onChange={(e) => setRegisterForm({ ...registerForm, confirmPassword: e.target.value })}
                      className={inputCls(true)}
                    />
                  </Field>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-12 rounded-xl bg-dental-600 hover:bg-dental-700 hover:-translate-y-0.5 hover:shadow-md hover:shadow-dental-700/20 disabled:opacity-60 disabled:translate-y-0 disabled:shadow-none text-white text-sm font-bold transition-all duration-200 active:scale-[0.99] mt-1"
                  >
                    {submitting ? "Đang xử lý..." : "Tạo tài khoản"}
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-col items-center gap-2">
            <button
              onClick={() => navigate("/")}
              className="text-xs text-dental-500 hover:text-dental-700 transition-colors flex items-center gap-1"
            >
              <i className="ph-bold ph-arrow-left text-xs"></i>
              Quay về trang chủ
            </button>
            <p className="text-xs text-neutral-300">
              © {new Date().getFullYear()} AndySmile Dental. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
