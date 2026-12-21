// Component trang xác thực mã OTP cho người dùng mới.
import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { verifyOtp } from "../../api/authApi";
import { getErrorMessage } from "../../utils/errorUtils";
import { withRedirect } from "../../utils/authRedirect";
import logo from "../../assets/logo.png";

export default function OtpPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { phoneNumber?: string; redirect?: string | null } | null;
  const phoneNumber = state?.phoneNumber || "";
  // Trang cần quay lại sau khi đăng nhập, được RegisterPage chuyển tiếp qua
  const loginPath = withRedirect("/login", state?.redirect);

  const [otp, setOtp] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Guard: không có phoneNumber thì về login
  if (!phoneNumber) {
    navigate("/login");
    return null;
  }

  // Xác thực OTP, nếu thành công thì về trang đăng nhập
  const handleVerify = async () => {
    if (otp.length !== 6) {
      toast.error("Vui lòng nhập đủ 6 số OTP");
      return;
    }
    setSubmitting(true);
    try {
      await verifyOtp({ phoneNumber, otp });
      toast.success("Xác thực thành công! Vui lòng đăng nhập.");
      navigate(loginPath);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "OTP không đúng hoặc đã hết hạn"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-subtle flex flex-col justify-center items-center px-6">
      <div className="w-full max-w-sm bg-surface-raised border border-line rounded-2xl p-8">
        {/* Header */}
        <div className="flex flex-col items-center mb-8">
          <img
            src={logo}
            alt="logo"
            className="w-12 h-12 object-contain mb-3"
          />
          <h1 className="text-ink text-xl font-medium">Xác thực OTP</h1>
          <p className="text-muted text-sm text-center mt-1">
            Mã OTP đã được gửi về email đăng ký
          </p>
          <span className="text-brand text-sm font-medium mt-1">
            {phoneNumber}
          </span>
        </div>

        {/* Input OTP */}
        <div className="space-y-4">
          <div>
            <label className="block text-sm text-muted mb-1.5">
              Mã OTP (6 số)
            </label>
            <input
              type="text"
              inputMode="numeric"
              className="w-full bg-surface-raised border border-line rounded-xl px-4 py-3 text-center text-xl tracking-[0.5em] text-ink outline-none focus:border-brand transition-colors"
              placeholder="------"
              value={otp}
              // Lọc chữ số trước rồi mới cắt 6 ký tự (maxLength sẽ cắt chuỗi dán trước khi lọc)
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              onKeyDown={(e) => e.key === "Enter" && handleVerify()}
            />
          </div>
          <button
            disabled={submitting}
            onClick={handleVerify}
            className="w-full bg-brand hover:bg-brand-hover disabled:opacity-50 text-on-brand rounded-xl py-2.5 text-sm font-medium transition-colors"
          >
            {submitting ? "Đang xác thực..." : "Xác nhận"}
          </button>
          <button
            onClick={() => navigate(loginPath)}
            className="w-full text-sm text-muted hover:text-muted transition-colors py-1"
          >
            Quay lại đăng nhập
          </button>
        </div>
      </div>
    </div>
  );
}
