// Component trang hoàn thiện hồ sơ sau khi đăng nhập Google.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { completeProfile } from "../../api/authApi";
import { getErrorMessage } from "../../utils/errorUtils";
import logo from "../../assets/logo.png";

// Field wrapper tái sử dụng từ LoginPage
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
    <label className="text-sm font-medium text-ink leading-none">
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
  "bg-surface-raised border border-line text-ink text-sm rounded-xl " +
  "focus:ring-4 focus:ring-brand/15 focus:border-brand " +
  "block w-full h-12 placeholder:text-placeholder outline-none transition-all shadow-xs " +
  (hasIcon ? "pl-10 pr-4" : "px-4");

export default function CompleteProfilePage() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    phoneNumber: "",
    dateOfBirth: "",
    gender: "" as "" | "0" | "1",
  });

  // Gửi thông tin bổ sung lên BE sau khi đăng nhập Google lần đầu
  const handleSubmit = async () => {
    if (!form.phoneNumber || !form.dateOfBirth || form.gender === "") {
      toast.error("Vui lòng điền đầy đủ thông tin");
      return;
    }
    // Kiểm tra định dạng số điện thoại Việt Nam cơ bản
    if (!/^(0[3-9]\d{8})$/.test(form.phoneNumber)) {
      toast.error("Số điện thoại không hợp lệ (ví dụ: 0356761818)");
      return;
    }
    setSubmitting(true);
    try {
      await completeProfile({
        phoneNumber: form.phoneNumber,
        dateOfBirth: form.dateOfBirth,
        gender: Number(form.gender),
      });
      toast.success("Cập nhật thông tin thành công");
      navigate("/");
    } catch (err) {
      toast.error(getErrorMessage(err, "Cập nhật thất bại, vui lòng thử lại"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-brand-soft px-4">
      <div className="w-full max-w-sm flex flex-col items-center">
        <img
          src={logo}
          alt="AndySmile Dental"
          className="w-20 h-20 object-contain"
        />
        <span className="mt-3 badge badge-success text-xs">
          Phòng khám nha khoa
        </span>

        <h1 className="text-2xl font-semibold text-ink mt-4 text-center tracking-tight">
          Hoàn thiện hồ sơ
        </h1>
        <p className="text-sm text-muted mt-1 text-center">
          Vui lòng bổ sung thông tin để sử dụng đầy đủ dịch vụ
        </p>

        <div className="w-full mt-7 bg-surface-raised rounded-2xl border border-brand/15 px-7 py-8 shadow-[0_4px_24px_rgba(0,0,0,0.06)]">
          <div className="flex flex-col gap-5">
            <Field label="Số điện thoại" icon="ph-phone">
              <input
                type="tel"
                placeholder="0356761818"
                value={form.phoneNumber}
                onChange={(e) =>
                  setForm({ ...form, phoneNumber: e.target.value })
                }
                className={inputCls(true)}
              />
            </Field>

            <Field label="Ngày sinh" icon="ph-calendar">
              <input
                type="date"
                value={form.dateOfBirth}
                max={new Date().toISOString().split("T")[0]}
                onChange={(e) =>
                  setForm({ ...form, dateOfBirth: e.target.value })
                }
                className={inputCls(true)}
              />
            </Field>

            <Field label="Giới tính">
              <div className="flex gap-3">
                {[
                  { value: "1", label: "Nam" },
                  { value: "0", label: "Nữ" },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      setForm({ ...form, gender: opt.value as "0" | "1" })
                    }
                    className={`flex-1 h-12 rounded-xl border text-sm font-medium transition-all duration-200 ${
                      form.gender === opt.value
                        ? "bg-brand border-brand text-on-brand shadow-sm"
                        : "bg-surface-raised border-line text-muted hover:border-brand/40"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </Field>

            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="w-full h-12 rounded-xl bg-brand hover:bg-brand-hover hover:-translate-y-0.5 hover:shadow-md hover:shadow-dental-700/20 disabled:opacity-60 disabled:translate-y-0 disabled:shadow-none text-on-brand text-sm font-semibold transition-all duration-200 active:scale-[0.99] mt-1"
            >
              {submitting ? "Đang lưu..." : "Hoàn tất đăng ký"}
            </button>
          </div>
        </div>

        <p className="text-xs text-placeholder mt-6">
          © {new Date().getFullYear()} AndySmile Dental. All rights reserved.
        </p>
      </div>
    </div>
  );
}
