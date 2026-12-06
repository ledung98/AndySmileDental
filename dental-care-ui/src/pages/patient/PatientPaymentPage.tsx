import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { canCollectInvoice, getPatientInvoice, type InvoiceResponse } from "../../api/invoiceApi";
import { startPatientVnPay } from "../../api/paymentApi";
import { formatCurrency } from "../../utils/formatUtils";
import { getErrorMessage } from "../../utils/errorUtils";

export default function PatientPaymentPage() {
  const enabled = import.meta.env.VITE_VNPAY_ENABLED === "true";
  const { bookingId } = useParams<{ bookingId: string }>();
  const [invoice, setInvoice] = useState<InvoiceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Đọc hóa đơn từ backend để bệnh nhân kiểm tra số tiền trước khi sang VNPay.
  useEffect(() => {
    let active = true;
    if (!bookingId) return;
    getPatientInvoice(bookingId)
      .then(({ data }) => { if (active) setInvoice(data.data); })
      .catch((err) => { if (active) setError(getErrorMessage(err, "Không thể tải hóa đơn")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [bookingId]);

  // URL do BE ký; FE không tự tạo hoặc sửa amount của giao dịch.
  const handlePayment = async () => {
    if (!enabled || !invoice || !canCollectInvoice(invoice) || submitting) return;
    setSubmitting(true);
    try {
      const { data } = await startPatientVnPay(invoice.invoiceId);
      window.location.assign(data.data.paymentUrl);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tạo giao dịch VNPay"));
      setSubmitting(false);
    }
  };

  return (
    <div className="p-4 md:p-6 max-w-2xl mx-auto space-y-4">
      <Link to="/patient/bookings" className="text-sm text-brand hover:underline">← Lịch hẹn của tôi</Link>
      <h1 className="page-title">Thanh toán hóa đơn</h1>
      {!enabled && <p className="text-warning">VNPay sandbox chưa được kích hoạt trên bản này.</p>}
      {loading && <p className="text-muted">Đang tải hóa đơn...</p>}
      {error && <p className="rounded-xl bg-danger-soft p-4 text-danger">{error}</p>}
      {!loading && !error && !invoice && <p className="text-muted">Chưa có hóa đơn cho lịch hẹn này.</p>}
      {invoice && (
        <div className="card p-5 space-y-4">
          <p className="text-sm text-muted">Mã lịch hẹn: {invoice.bookingCode}</p>
          <div className="space-y-2">
            {invoice.items.map((item) => (
              <div key={item.invoiceItemId} className="flex justify-between gap-3 text-sm">
                <span>{item.description} × {item.quantity}</span>
                <span>{formatCurrency(item.subtotal)}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-between border-t border-line pt-3 font-medium">
            <span>Tổng tiền</span><span>{formatCurrency(invoice.finalAmount)}</span>
          </div>
          {enabled && canCollectInvoice(invoice) ? (
            <button type="button" className="btn btn-primary w-full" disabled={submitting}
              onClick={handlePayment}>
              {submitting ? "Đang chuyển đến VNPay..." : "Thanh toán qua VNPay"}
            </button>
          ) : (
            <p className="text-sm text-warning">Hóa đơn hiện chưa thể thanh toán qua VNPay.</p>
          )}
        </div>
      )}
    </div>
  );
}
