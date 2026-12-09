// Trang đăng ký tài khoản bệnh nhân. Đăng nhập nằm ở trang riêng /login.
import { useId, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { register } from "../../api/authApi";
import { getErrorMessage } from "../../utils/errorUtils";
import AuthShell from "../../components/auth/AuthShell";
import { AuthField, authInputCls, authSubmitCls } from "../../components/auth/AuthField";
import { getSafeRedirect, withRedirect } from "../../utils/authRedirect";

type FieldKey = "phone" | "email" | "password" | "confirm";

interface RegisterForm {
  phoneNumber: string;
  email: string;
  password: string;
  confirmPassword: string;
}

// Câu báo lỗi chỉ cách sửa, không trách người dùng; trả về undefined khi hợp lệ
function validateField(key: FieldKey, form: RegisterForm): string | undefined {
  switch (key) {
    case "phone":
      return form.phoneNumber.trim() ? undefined : "Nhập số điện thoại";
    case "email":
      if (!form.email.trim()) return "Nhập email để nhận mã OTP";
      return /^\S+@\S+\.\S+$/.test(form.email.trim()) ? undefined : "Nhập email dạng ten@gmail.com";
    case "password":
      return form.password.length >= 8 ? undefined : "Nhập mật khẩu từ 8 ký tự trở lên";
    case "confirm":
      if (!form.confirmPassword) return "Nhập lại mật khẩu";
      return form.confirmPassword === form.password ? undefined : "Nhập lại đúng mật khẩu ở ô trên";
  }
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const uid = useId();
  // Trang cần quay lại sau khi đăng ký, đăng nhập xong; được chuyển tiếp qua bước OTP
  const [searchParams] = useSearchParams();
  const redirect = getSafeRedirect(searchParams.get("redirect"));

  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<RegisterForm>({
    phoneNumber: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  // Lỗi từng ô: chỉ báo sau khi rời ô lần đầu hoặc khi bấm nút, xoá ngay khi người dùng gõ lại
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const fieldId: Record<FieldKey, string> = {
    phone: `${uid}-reg-phone`,
    email: `${uid}-reg-email`,
    password: `${uid}-reg-password`,
    confirm: `${uid}-reg-confirm`,
  };
  const checkField = (key: FieldKey) =>
    setErrors((prev) => ({ ...prev, [key]: validateField(key, form) }));
  const clearError = (key: FieldKey) =>
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  // Kiểm tra cả form khi bấm nút; có lỗi thì đưa con trỏ tới ô sai đầu tiên
  const validateAll = () => {
    const keys: FieldKey[] = ["phone", "email", "password", "confirm"];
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

  // Gửi đăng ký, thành công thì sang bước nhập OTP và mang theo trang cần quay lại
  const handleRegister = async () => {
    if (!validateAll()) return;
    setSubmitting(true);
    try {
      await register({ phoneNumber: form.phoneNumber, email: form.email, password: form.password });
      toast.success("Đã gửi OTP về email");
      navigate("/register/verify", { state: { phoneNumber: form.phoneNumber, redirect } });
    } catch (err) {
      toast.error(getErrorMessage(err, "Đăng ký thất bại"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Tạo tài khoản"
      subtitle="Điền thông tin để đăng ký tài khoản mới"
      footer={
        <>
          Đã có tài khoản?{" "}
          <Link
            to={withRedirect("/login", redirect)}
            className="font-semibold text-brand hover:text-brand transition-colors"
          >
            Đăng nhập
          </Link>
        </>
      }
    >
      <form noValidate className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); handleRegister(); }}>
        <AuthField error={errors.phone} id={fieldId.phone} label="Số điện thoại" icon="ph-phone">
          <input
            id={fieldId.phone}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="0356761818"
            value={form.phoneNumber}
            onChange={(e) => { setForm({ ...form, phoneNumber: e.target.value }); clearError("phone"); }}
            {...fieldProps("phone")}
          />
        </AuthField>
        <AuthField error={errors.email} id={fieldId.email} label="Email" icon="ph-envelope-simple">
          <input
            id={fieldId.email}
            type="email"
            autoComplete="email"
            placeholder="email@gmail.com"
            value={form.email}
            onChange={(e) => { setForm({ ...form, email: e.target.value }); clearError("email"); }}
            {...fieldProps("email")}
          />
        </AuthField>
        <AuthField error={errors.password} id={fieldId.password} label="Mật khẩu" icon="ph-lock-key">
          <input
            id={fieldId.password}
            type="password"
            autoComplete="new-password"
            placeholder="Ít nhất 8 ký tự"
            value={form.password}
            onChange={(e) => { setForm({ ...form, password: e.target.value }); clearError("password"); }}
            {...fieldProps("password")}
          />
        </AuthField>
        <AuthField error={errors.confirm} id={fieldId.confirm} label="Xác nhận mật khẩu" icon="ph-lock-key-open">
          <input
            id={fieldId.confirm}
            type="password"
            autoComplete="new-password"
            placeholder="Nhập lại mật khẩu"
            value={form.confirmPassword}
            onChange={(e) => { setForm({ ...form, confirmPassword: e.target.value }); clearError("confirm"); }}
            {...fieldProps("confirm")}
          />
        </AuthField>
        <button type="submit" disabled={submitting} className={authSubmitCls}>
          {submitting ? "Đang xử lý..." : "Tạo tài khoản"}
        </button>
      </form>
    </AuthShell>
  );
}
