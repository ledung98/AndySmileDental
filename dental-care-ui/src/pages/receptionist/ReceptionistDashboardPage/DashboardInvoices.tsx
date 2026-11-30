import { ReceiptText } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import PaymentMethodPicker from "../../../components/ui/PaymentMethodPicker";
import { isOfflineChannel, isVnPaySelected, type PaymentChannel } from "../../../components/ui/paymentChannel";
import { markPaidByCashier } from "../../../api/cashierApi";
import { buildVietQRUrl } from "../../../api/invoiceApi";
import type { ReceptionistPendingInvoice } from "../../../types/dashboard";
import { getErrorMessage } from "../../../utils/errorUtils";
import { createIdempotencyKey } from "../../../utils/idempotency";
import { formatCurrency, formatWaitTime } from "./dashboardUtils";

interface DashboardInvoicesProps {
  invoices: ReceptionistPendingInvoice[];
  onPaid: (invoiceId: string) => void;
  compact?: boolean;
  onViewAll?: () => void;
}

// Hiển thị hóa đơn chờ thu theo dạng bảng hoặc danh sách gọn trên màn hình check-in.
export default function DashboardInvoices({ invoices, onPaid, compact = false, onViewAll }: DashboardInvoicesProps) {
  const [selected, setSelected] = useState<ReceptionistPendingInvoice | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentChannel | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const paymentKey = useRef<string | null>(null);

  // Cùng điều kiện thu với trang Cashier, Backend vẫn kiểm tra lại trong transaction.
  const canCollect = (invoice: ReceptionistPendingInvoice) =>
    (invoice.collectionFlow === "POST_EXAM" && invoice.clinicalCompletedAt != null
      && invoice.bookingStatus === 7)
    || (invoice.collectionFlow === "PRE_PROCEDURE" && invoice.clinicalCompletedAt == null
      && invoice.bookingStatus === 7)
    || invoice.collectionFlow === "SCHEDULE_ONLY";

  const openPayment = (invoice: ReceptionistPendingInvoice) => {
    if (!canCollect(invoice)) {
      toast.warning(invoice.collectionFlow === "POST_EXAM"
        ? "Chờ bác sĩ bấm Hoàn thành ca khám trước khi thu tiền."
        : "Chờ bác sĩ xác nhận luồng khoản thu cũ.");
      return;
    }
    paymentKey.current = null;
    setSelected(invoice);
    setPaymentMethod(null);
  };

  // Xác nhận thu tiền tại chỗ và loại hóa đơn đã xử lý khỏi danh sách.
  const confirmPayment = async () => {
    if (!selected || !canCollect(selected) || !isOfflineChannel(paymentMethod)) return;
    paymentKey.current ??= createIdempotencyKey();
    setSubmitting(true);
    try {
      await markPaidByCashier(selected.invoiceId, paymentKey.current);
      paymentKey.current = null;
      toast.success(`Đã xác nhận thu tiền cho lịch hẹn ${selected.bookingCode}.`);
      onPaid(selected.invoiceId);
      setSelected(null);
      setPaymentMethod(null);
    } catch (error) {
      toast.error(getErrorMessage(error, "Xác nhận thu tiền thất bại"));
    } finally {
      setSubmitting(false);
    }
  };

  // VNPay đã xác nhận hóa đơn PAID: loại khỏi danh sách và đóng modal.
  const handleVnPayPaid = () => {
    if (!selected) return;
    onPaid(selected.invoiceId);
    setSelected(null);
    setPaymentMethod(null);
  };

  return <>
    <section className={compact ? "card p-4" : "card"}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div><h2 className="flex items-center gap-2 text-sm font-medium text-neutral-800 dark:text-neutral-100">{compact && <ReceiptText size={17} className="text-dental-600" />}Hóa đơn chờ thanh toán</h2><p className="mt-1 text-xs text-neutral-500">{compact ? "Thu tiền nhanh ngay tại màn hình tiếp nhận" : "5 hóa đơn chờ lâu nhất"}</p></div>
        <span className="badge badge-warning shrink-0">{invoices.length} chờ thu</span>
      </div>
      {invoices.length === 0 ? (
        <div className={compact ? "rounded-2xl border border-dashed border-neutral-200 py-6 text-center text-neutral-400" : "flex min-h-44 flex-col items-center justify-center text-center text-neutral-400"}><i className="ph ph-receipt mb-2 text-3xl" /><p className="text-sm font-medium text-neutral-600 dark:text-neutral-300">Không có hóa đơn chờ thu</p><p className="mt-1 text-xs">Hóa đơn mới sẽ tự động xuất hiện tại đây.</p></div>
      ) : compact ? (
        <div className="space-y-2">{invoices.map((invoice) => <article key={invoice.invoiceId} className="rounded-xl border border-neutral-200 p-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-medium text-neutral-800">{invoice.patientName}</p><p className="mt-0.5 truncate text-xs text-neutral-400" title={invoice.bookingCode}>{invoice.bookingCode}</p></div><p className="shrink-0 text-sm font-medium text-dental-700">{formatCurrency(invoice.finalAmount)}</p></div><div className="mt-2 flex items-center justify-between gap-3"><span className="text-xs text-neutral-500">Chờ {formatWaitTime(invoice.pendingSince)}</span><button type="button" className="btn btn-sm btn-primary" disabled={!canCollect(invoice)} onClick={() => openPayment(invoice)}>{canCollect(invoice) ? "Thu tiền" : "Chờ bác sĩ"}</button></div></article>)}</div>
      ) : (
        <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Bệnh nhân</th><th>Bác sĩ</th><th>Dịch vụ</th><th>Số tiền</th><th>Thời gian chờ</th><th className="text-right">Thao tác</th></tr></thead><tbody>{invoices.map((invoice) => <tr key={invoice.invoiceId}><td><p className="font-medium text-neutral-800 dark:text-neutral-100">{invoice.patientName}</p><p className="text-xs text-neutral-400">{invoice.bookingCode}</p></td><td>{invoice.doctorName}</td><td className="max-w-72 truncate" title={invoice.serviceSummary}>{invoice.serviceSummary || "Chưa có mô tả"}</td><td className="font-medium text-dental-700">{formatCurrency(invoice.finalAmount)}</td><td>{formatWaitTime(invoice.pendingSince)}</td><td className="text-right"><button type="button" className="btn btn-sm btn-primary" disabled={!canCollect(invoice)} onClick={() => openPayment(invoice)}>{canCollect(invoice) ? "Thu tiền" : "Chờ bác sĩ"}</button></td></tr>)}</tbody></table></div>
      )}
      {compact && onViewAll && <button type="button" className="btn btn-secondary mt-3 w-full" onClick={onViewAll}>Mở quầy thu ngân</button>}
    </section>
    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/40 p-4" role="dialog" aria-modal="true" aria-label="Xác nhận thu tiền"><div className="flex w-full max-w-xl max-h-[90vh] flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-surface-raised"><div className="min-h-0 flex-1 overflow-y-auto p-6"><div className="mb-5 flex items-start justify-between"><div><h3 className="font-medium text-neutral-800 dark:text-neutral-100">Thu tiền hóa đơn</h3><p className="mt-1 text-sm text-neutral-500">{selected.patientName}, {selected.bookingCode}</p></div><button type="button" className="btn btn-sm btn-ghost" disabled={submitting} onClick={() => setSelected(null)} aria-label="Đóng"><i className="ph ph-x text-lg" /></button></div><div className="mb-5 rounded-2xl bg-surface-subtle p-4"><p className="text-xs text-neutral-500">Số tiền cần thu</p><p className="mt-1 text-xl font-medium text-dental-700">{formatCurrency(selected.finalAmount)}</p></div><PaymentMethodPicker value={paymentMethod} onChange={setPaymentMethod} amount={selected.finalAmount} bookingRef={selected.bookingCode} buildQrUrl={buildVietQRUrl} vnpayInvoiceId={selected.invoiceId} onVnPayPaid={handleVnPayPaid} /></div><div className="flex shrink-0 justify-end gap-3 border-t border-neutral-200 px-6 py-4"><button type="button" className="btn btn-secondary" disabled={submitting} onClick={() => setSelected(null)}>Đóng</button>{!isVnPaySelected(paymentMethod, selected.invoiceId) && <button type="button" className="btn btn-primary" disabled={submitting || !isOfflineChannel(paymentMethod)} onClick={confirmPayment}>{submitting ? "Đang xác nhận..." : "Xác nhận đã nhận tiền"}</button>}</div></div></div>}
  </>;
}
