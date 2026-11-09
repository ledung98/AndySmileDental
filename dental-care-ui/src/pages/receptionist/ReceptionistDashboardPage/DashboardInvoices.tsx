import { useState } from "react";
import { toast } from "sonner";
import PaymentMethodPicker from "../../../components/ui/PaymentMethodPicker";
import { markPaidByCashier } from "../../../api/cashierApi";
import { buildVietQRUrl } from "../../../api/invoiceApi";
import type { ReceptionistPendingInvoice } from "../../../types/dashboard";
import { getErrorMessage } from "../../../utils/errorUtils";
import { formatCurrency, formatWaitTime } from "./dashboardUtils";

export default function DashboardInvoices({ invoices, onPaid }: { invoices: ReceptionistPendingInvoice[]; onPaid: (invoiceId: string) => void }) {
  const [selected, setSelected] = useState<ReceptionistPendingInvoice | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Xác nhận thu tiền ngay trên dashboard và loại invoice đã xử lý khỏi danh sách.
  const confirmPayment = async () => {
    if (!selected || paymentMethod === null) return;
    setSubmitting(true);
    try {
      await markPaidByCashier(selected.invoiceId, paymentMethod);
      toast.success(`Đã xác nhận thu tiền cho lịch hẹn ${selected.bookingCode}.`);
      onPaid(selected.invoiceId); setSelected(null); setPaymentMethod(null);
    } catch (error) { toast.error(getErrorMessage(error, "Xác nhận thu tiền thất bại")); }
    finally { setSubmitting(false); }
  };

  return <><section className="card"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-sm font-medium text-neutral-800 dark:text-neutral-100">Invoice chờ thanh toán</h2><p className="mt-1 text-xs text-neutral-500">5 hóa đơn chờ lâu nhất</p></div><span className="badge badge-warning">{invoices.length} chờ thu</span></div>
    {invoices.length === 0 ? <div className="flex min-h-44 flex-col items-center justify-center text-center text-neutral-400"><i className="ph ph-receipt mb-2 text-3xl"/><p className="text-sm font-medium text-neutral-600 dark:text-neutral-300">Không có invoice chờ thu</p><p className="mt-1 text-xs">Invoice mới sẽ tự động xuất hiện tại đây.</p></div> : <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Bệnh nhân</th><th>Bác sĩ</th><th>Dịch vụ</th><th>Số tiền</th><th>Thời gian chờ</th><th className="text-right">Thao tác</th></tr></thead><tbody>{invoices.map(invoice => <tr key={invoice.invoiceId}><td><p className="font-medium text-neutral-800 dark:text-neutral-100">{invoice.patientName}</p><p className="text-xs text-neutral-400">{invoice.bookingCode}</p></td><td>{invoice.doctorName}</td><td className="max-w-72 truncate" title={invoice.serviceSummary}>{invoice.serviceSummary || "Chưa có mô tả"}</td><td className="font-medium text-dental-700">{formatCurrency(invoice.finalAmount)}</td><td>{formatWaitTime(invoice.pendingSince)}</td><td className="text-right"><button className="btn btn-sm btn-primary" onClick={() => { setSelected(invoice); setPaymentMethod(null); }}>Thu tiền</button></td></tr>)}</tbody></table></div>}
  </section>
  {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/40 p-4" role="dialog" aria-modal="true" aria-label="Xác nhận thu tiền"><div className="w-full max-w-lg rounded-2xl border border-neutral-200 bg-surface-raised p-6"><div className="mb-5 flex items-start justify-between"><div><h3 className="font-medium text-neutral-800 dark:text-neutral-100">Thu tiền hóa đơn</h3><p className="mt-1 text-sm text-neutral-500">{selected.patientName}, {selected.bookingCode}</p></div><button className="btn btn-sm btn-ghost" disabled={submitting} onClick={() => setSelected(null)} aria-label="Đóng"><i className="ph ph-x text-lg"/></button></div><div className="mb-5 rounded-2xl bg-surface-subtle p-4"><p className="text-xs text-neutral-500">Số tiền cần thu</p><p className="mt-1 text-xl font-medium text-dental-700">{formatCurrency(selected.finalAmount)}</p></div><PaymentMethodPicker value={paymentMethod} onChange={setPaymentMethod} amount={selected.finalAmount} bookingRef={selected.bookingCode} buildQrUrl={buildVietQRUrl}/><div className="mt-6 flex justify-end gap-3"><button className="btn btn-secondary" disabled={submitting} onClick={() => setSelected(null)}>Hủy</button><button className="btn btn-primary" disabled={submitting || paymentMethod === null} onClick={confirmPayment}>{submitting ? "Đang xác nhận..." : "Xác nhận đã nhận tiền"}</button></div></div></div>}
  </>;
}
