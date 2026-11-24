import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getVnPayStatus, type PaymentStatusResponse } from "../../api/paymentApi";
import useAuthStore from "../../store/authStore";
import { formatCurrency } from "../../utils/formatUtils";

export default function PaymentResultPage() {
  const [params] = useSearchParams();
  const reference = params.get("vnp_TxnRef");
  const role = useAuthStore((state) => state.role);
  const [payment, setPayment] = useState<PaymentStatusResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Polling giới hạn để đợi IPN; Return URL không tự xác nhận giao dịch.
  useEffect(() => {
    if (!reference || (role !== "PATIENT" && role !== "ADMIN" && role !== "RECEPTIONIST")) return;
    let active = true;
    let checks = 0;
    const cashier = role !== "PATIENT";
    const readStatus = async () => {
      try {
        const { data } = await getVnPayStatus(reference, cashier);
        if (!active) return;
        setPayment(data.data);
        setError(null);
        if (data.data.status !== "PENDING" || ++checks >= 10) clearInterval(timer);
      } catch {
        if (active) setError("Chưa thể xác minh thanh toán. Vui lòng kiểm tra lại trong lịch hẹn.");
        clearInterval(timer);
      }
    };
    const timer = setInterval(readStatus, 3000);
    void readStatus();
    return () => { active = false; clearInterval(timer); };
  }, [reference, role]);

  const success = payment?.status === "SUCCESS" && payment.invoiceStatus === 2;
  const failed = payment?.status === "FAILED" || payment?.status === "CANCELLED" || payment?.status === "EXPIRED";
  const backUrl = role === "PATIENT" ? "/patient/bookings"
    : role === "RECEPTIONIST" ? "/receptionist/checkin?tab=payments"
    : role === "ADMIN" ? "/admin/cashier" : "/login";

  return (
    <div className="min-h-screen bg-surface-base p-4 flex items-center justify-center">
      <div className="card w-full max-w-lg p-6 space-y-4 text-center">
        <h1 className="text-xl font-semibold text-neutral-900">Kết quả thanh toán VNPay</h1>
        {!reference && <p className="text-red-700">Thiếu mã giao dịch để kiểm tra.</p>}
        {reference && (!role || role === "DOCTOR") &&
          <p className="text-amber-800">Hãy nhờ thu ngân kiểm tra kết quả bằng mã giao dịch {reference}. Nếu bạn có tài khoản bệnh nhân, hãy đăng nhập để xem trạng thái.</p>}
        {error && <p className="text-amber-800">{error}</p>}
        {reference && role && role !== "DOCTOR" && !payment && !error &&
          <p>Đang xác minh thanh toán...</p>}
        {success && <p className="text-teal-700">Thanh toán thành công: {formatCurrency(payment?.amount ?? 0)}</p>}
        {failed && <p className="text-red-700">Giao dịch chưa thành công. Hóa đơn vẫn chờ thu nếu chưa có khoản thanh toán khác.</p>}
        {payment?.status === "PENDING" && <p className="text-amber-800">Đang chờ VNPay xác nhận. Vui lòng chưa thanh toán lại.</p>}
        <Link className="btn btn-secondary" to={backUrl}>
          {role && role !== "DOCTOR" ? "Quay lại ứng dụng" : "Đăng nhập"}
        </Link>
      </div>
    </div>
  );
}
