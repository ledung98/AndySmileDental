import { useState } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { login } from "../../../api/authApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import useAuthStore from "../../../store/authStore";
import DialogA11y from "../../../components/shared/DialogA11y";

interface BookingFlowLoginModalProps {
  onSuccess: () => void;
  onClose: () => void;
}

// Modal đăng nhập inline trong luồng đặt lịch — giữ nguyên state stepper sau khi login
// Chỉ hỗ trợ đăng nhập bằng SĐT/email + mật khẩu, không có Google OAuth để giữ modal gọn
export default function BookingFlowLoginModal({ onSuccess, onClose }: BookingFlowLoginModalProps) {
  const setAuth = useAuthStore((s) => s.setAuth);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Đăng nhập: sau khi thành công gọi onSuccess để BookingFlow tiếp tục từ bước hiện tại
  async function handleLogin() {
    if (!identifier.trim() || !password) {
      toast.error("Vui lòng nhập đầy đủ thông tin");
      return;
    }
    setSubmitting(true);
    try {
      const res = await login({ identifier: identifier.trim(), password });
      const { accountId, roles } = res.data.data;
      const role = roles[0] as "ADMIN" | "DOCTOR" | "PATIENT" | "RECEPTIONIST";
      if (role !== "PATIENT") {
        toast.error("Tài khoản này không phải tài khoản bệnh nhân");
        return;
      }
      setAuth(accountId, role);
      toast.success("Đăng nhập thành công", { duration: 2000 });
      onSuccess();
    } catch (err) {
      toast.error(getErrorMessage(err, "Sai thông tin đăng nhập, vui lòng thử lại"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <DialogA11y onClose={onClose} />
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-base font-medium text-neutral-800">Đăng nhập để tiếp tục</h2>
          <button
            className="text-neutral-400 hover:text-neutral-600 bg-transparent border-0 cursor-pointer"
            onClick={onClose}
            disabled={submitting}
            aria-label="Đóng"
          >
            <X size={20} />
          </button>
        </div>

        <p className="text-sm text-neutral-500">
          Bạn cần đăng nhập bằng tài khoản bệnh nhân để hoàn tất đặt lịch.
          Dịch vụ bạn đã chọn sẽ được giữ nguyên.
        </p>

        {/* Form */}
        <div className="space-y-3">
          <div>
            <label className="form-label" htmlFor="booking-login-id">Số điện thoại hoặc email</label>
            <input
              id="booking-login-id"
              autoComplete="username"
              className="form-input w-full"
              placeholder="0901234567 hoặc email@example.com"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              disabled={submitting}
              autoFocus
            />
          </div>
          <div>
            <label className="form-label" htmlFor="booking-login-password">Mật khẩu</label>
            <input
              id="booking-login-password"
              autoComplete="current-password"
              type="password"
              className="form-input w-full"
              placeholder="Nhập mật khẩu..."
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              onKeyDown={(e) => { if (e.key === "Enter") handleLogin(); }}
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            className="btn btn-secondary flex-1"
            onClick={onClose}
            disabled={submitting}
          >
            Để sau
          </button>
          <button
            className="btn btn-primary flex-1"
            onClick={handleLogin}
            disabled={submitting || !identifier.trim() || !password}
          >
            {submitting ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>
        </div>
      </div>
    </div>
  );
}
