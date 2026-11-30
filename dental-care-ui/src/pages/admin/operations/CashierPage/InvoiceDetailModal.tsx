// Modal chi tiết hóa đơn — xác nhận thu tiền (tab pending) hoặc xem lại (tab paid)
import PaymentMethodPicker from "../../../../components/ui/PaymentMethodPicker";
import { isOfflineChannel, isVnPaySelected, type PaymentChannel } from "../../../../components/ui/paymentChannel";
import { formatCurrency, formatDateTime } from "../../../../utils/formatUtils";
import { buildVietQRUrl, canCollectInvoice, type InvoiceResponse } from "../../../../api/invoiceApi";
import { invoiceKindLabel } from "./invoiceLabels";

interface InvoiceDetailModalProps {
  invoice: InvoiceResponse;
  tab: "pending" | "paid";
  paymentMethod: PaymentChannel | null;
  confirming: boolean;
  // VNPay đã xác nhận Invoice PAID, container đóng modal và tải lại danh sách.
  onVnPayPaid: () => void;
  onPaymentMethodChange: (v: PaymentChannel) => void;
  onConfirm: () => void;
  onCancelInvoice: () => void;
  onClose: () => void;
}

// Modal dùng chung cho cả tab pending (thu tiền) và paid (xem lại)
export default function InvoiceDetailModal({
  invoice,
  tab,
  paymentMethod,
  confirming,
  onVnPayPaid,
  onPaymentMethodChange,
  onConfirm,
  onCancelInvoice,
  onClose,
}: InvoiceDetailModalProps) {
  const collectible = canCollectInvoice(invoice);
  // Tab chờ thu có thể thu tiền thì chia hai cột: thông tin hóa đơn bên trái, thanh toán bên phải.
  const twoColumns = tab === "pending" && collectible;
  // Kênh VNPay tự xác nhận nên không hiện nút xác nhận thủ công, lễ tân chỉ cần bấm Đóng.
  const vnpayActive = twoColumns && isVnPaySelected(paymentMethod, invoice.invoiceId);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 backdrop-blur-sm p-4">
      <div className={`card flex w-full max-h-[90vh] flex-col overflow-hidden rounded-2xl border border-neutral-200 p-0 ${
        twoColumns ? "max-w-5xl" : "max-w-lg"
      }`}>
        <div className="flex shrink-0 items-center justify-between px-6 py-4 border-b border-neutral-200">
          <div>
            <h2 className="text-lg font-medium text-neutral-800">
              {tab === "pending" ? "Xác nhận thu tiền" : "Chi tiết hóa đơn đã thu"}
            </h2>
            <p className="text-sm text-neutral-500 mt-0.5">
              {invoice.bookingCode} · {invoiceKindLabel(invoice)}
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={confirming}
            className="btn btn-secondary btn-sm w-8 h-8 flex items-center justify-center"
          >
            ✕
          </button>
        </div>

        <div className={`min-h-0 flex-1 overflow-y-auto p-6 ${
          twoColumns ? "grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : "space-y-5"
        }`}>
          <div className="space-y-5">
          <section>
            <h3 className="form-label mb-2">Bệnh nhân</h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-neutral-500">Họ tên</span>
                <p className="font-medium text-neutral-800 mt-0.5">
                  {invoice.patientName}
                </p>
              </div>
              <div>
                <span className="text-neutral-500">Mã bệnh nhân</span>
                <p className="font-medium text-neutral-800 mt-0.5">
                  {invoice.patientCode}
                </p>
              </div>
              <div className="col-span-2">
                <span className="text-neutral-500">Số điện thoại</span>
                <p className="font-medium text-neutral-800 mt-0.5">
                  {invoice.patientPhone || "—"}
                </p>
              </div>
            </div>
          </section>

          <section>
            <h3 className="form-label mb-2">Danh sách dịch vụ</h3>
            <table className="data-table w-full">
              <thead>
                <tr>
                  <th>Dịch vụ / Mô tả</th>
                  <th>Đơn giá</th>
                  <th>SL</th>
                  <th>Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                {invoice.items.map((item) => (
                  <tr key={item.invoiceItemId}>
                    <td>{item.serviceName ?? item.description}</td>
                    <td>{formatCurrency(item.unitPrice)}</td>
                    <td>{item.quantity}</td>
                    <td>{formatCurrency(item.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex items-center justify-between mt-3 rounded-xl bg-neutral-50 px-4 py-3">
              <span className="text-sm text-neutral-600">
                {tab === "pending" ? "Tổng tiền cần thu" : "Tổng tiền đã thu"}
              </span>
              <span className="text-lg font-semibold text-dental-700">{formatCurrency(invoice.finalAmount)}</span>
            </div>
          </section>
          </div>

          {tab === "paid" ? (
            <section>
              <h3 className="form-label mb-2">Thông tin thu tiền</h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-neutral-500">Phương thức</span>
                  <p className="font-medium text-neutral-800 mt-0.5">
                    {invoice.paymentMethod === 0
                      ? "Thu tại quầy"
                      : invoice.paymentMethod === 1
                      ? "VNPAY"
                      : "—"}
                  </p>
                </div>
                <div>
                  <span className="text-neutral-500">Thời gian thu</span>
                  <p className="font-medium text-neutral-800 mt-0.5">
                    {invoice.paidAt ? formatDateTime(invoice.paidAt) : "—"}
                  </p>
                </div>
              </div>
            </section>
          ) : (
            <section className={twoColumns ? "md:border-l md:border-neutral-200 md:pl-6" : undefined}>
              <h3 className="form-label mb-2">Phương thức thanh toán</h3>
              {!collectible && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
                {invoice.collectionFlow === "POST_EXAM"
                  ? "Chờ bác sĩ bấm Hoàn thành ca khám trước khi thu tiền."
                  : "Chờ bác sĩ xác nhận luồng khoản thu cũ trước khi thu tiền."}
              </p>}
              {collectible && <PaymentMethodPicker
                value={paymentMethod}
                onChange={onPaymentMethodChange}
                amount={invoice.finalAmount}
                bookingRef={invoice.bookingCode}
                buildQrUrl={buildVietQRUrl}
                vnpayInvoiceId={invoice.invoiceId}
                onVnPayPaid={onVnPayPaid}
              />}
            </section>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 px-6 py-4 border-t border-neutral-200">
          {/* Hủy hóa đơn tách sang trái để không bấm nhầm với Đóng */}
          <div>
            {tab === "pending" && (
              <button type="button" onClick={onCancelInvoice} disabled={confirming} className="btn btn-danger btn-sm">
                Hủy hóa đơn
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={confirming}
              className="btn btn-secondary btn-sm"
            >
              Đóng
            </button>
            {tab === "pending" && collectible && !vnpayActive && (
              <button
                type="button"
                onClick={onConfirm}
                disabled={!isOfflineChannel(paymentMethod) || confirming}
                className="btn btn-primary btn-sm disabled:opacity-60"
              >
                {confirming ? "Đang xử lý..." : "Xác nhận đã nhận tiền"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
