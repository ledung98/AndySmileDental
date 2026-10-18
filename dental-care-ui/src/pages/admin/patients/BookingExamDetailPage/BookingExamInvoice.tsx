// Hóa đơn: danh sách dịch vụ, tổng tiền, trạng thái và phương thức thanh toán
import type { InvoiceResponse } from "../../../../api/invoiceApi";

const INVOICE_STATUS_LABEL: Record<number, string> = {
  0: "Đang soạn",
  1: "Chờ thu tiền",
  2: "Đã thanh toán",
  3: "Đã huỷ",
};

const INVOICE_STATUS_BADGE: Record<number, string> = {
  0: "badge badge-warning",
  1: "badge badge-warning",
  2: "badge badge-success",
  3: "badge badge-danger",
};

const PAYMENT_METHOD_LABEL: Record<number, string> = {
  0: "Tiền mặt",
  1: "VietQR / Chuyển khoản",
};

function formatDate(val: string | null | undefined): string {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d.getTime())) return val;
  return d.toLocaleDateString("vi-VN");
}

function formatDateTime(val: string | null | undefined): string {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d.getTime())) return val;
  return d.toLocaleString("vi-VN");
}

function formatCurrency(val: number | null | undefined): string {
  if (val == null) return "—";
  return val.toLocaleString("vi-VN") + "đ";
}

interface Props {
  invoice: InvoiceResponse;
}

export default function BookingExamInvoice({ invoice }: Props) {
  return (
    <div className="card p-5 space-y-4">
      <div className="flex justify-between items-start">
        <h3 className="font-medium text-neutral-700 text-sm">Hóa đơn</h3>
        <span className={INVOICE_STATUS_BADGE[invoice.status] ?? "badge"}>
          {INVOICE_STATUS_LABEL[invoice.status] ?? "—"}
        </span>
      </div>
      <dl className="space-y-2 text-sm">
        <div className="flex gap-2">
          <dt className="w-40 text-neutral-400 shrink-0">Mã hóa đơn</dt>
          <dd className="font-mono text-xs text-neutral-600">{invoice.invoiceId}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="w-40 text-neutral-400 shrink-0">Ngày lập</dt>
          <dd className="text-neutral-800">{formatDate(invoice.createdAt)}</dd>
        </div>
        {invoice.status === 2 && (
          <>
            <div className="flex gap-2">
              <dt className="w-40 text-neutral-400 shrink-0">Thời gian thu</dt>
              <dd className="text-neutral-800">{formatDateTime(invoice.paidAt)}</dd>
            </div>
            {invoice.paymentMethod != null && (
              <div className="flex gap-2">
                <dt className="w-40 text-neutral-400 shrink-0">Phương thức</dt>
                <dd className="text-neutral-800">{PAYMENT_METHOD_LABEL[invoice.paymentMethod] ?? "—"}</dd>
              </div>
            )}
          </>
        )}
      </dl>
      {invoice.items.length > 0 && (
        <div className="pt-3 border-t border-neutral-100 space-y-2">
          {invoice.items.map((item) => (
            <div key={item.invoiceItemId} className="flex justify-between text-sm">
              <span className="text-neutral-700">{item.description || item.serviceName || "—"}</span>
              <span className="text-neutral-600">{formatCurrency(item.subtotal)}</span>
            </div>
          ))}
          <div className="pt-2 border-t border-neutral-100 flex justify-between font-medium">
            <span className="text-neutral-700">Tổng tiền</span>
            <span className="text-dental-700">{formatCurrency(invoice.finalAmount)}</span>
          </div>
        </div>
      )}
    </div>
  );
}
