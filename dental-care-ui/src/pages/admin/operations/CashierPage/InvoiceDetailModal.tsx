// Modal chi tiết hóa đơn — xác nhận thu tiền (tab pending) hoặc xem lại (tab paid)
import PaymentMethodPicker, { type OfflinePaymentChannel } from "../../../../components/ui/PaymentMethodPicker";
import { formatCurrency, formatDateTime } from "../../../../utils/formatUtils";
import { buildVietQRUrl, canCollectInvoice, type InvoiceResponse } from "../../../../api/invoiceApi";
import { invoiceKindLabel } from "./InvoiceTab";
import type { PaymentStartResponse } from "../../../../api/paymentApi";
import { toast } from "sonner";

interface InvoiceDetailModalProps {
  invoice: InvoiceResponse;
  tab: "pending" | "paid";
  paymentMethod: OfflinePaymentChannel | null;
  confirming: boolean;
  vnPayPayment: PaymentStartResponse | null;
  onCreateVnPay: () => void;
  onCheckVnPay: () => void;
  onReconcileVnPay: () => void;
  onPaymentMethodChange: (v: OfflinePaymentChannel) => void;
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
  vnPayPayment,
  onCreateVnPay,
  onCheckVnPay,
  onReconcileVnPay,
  onPaymentMethodChange,
  onConfirm,
  onCancelInvoice,
  onClose,
}: InvoiceDetailModalProps) {
  const collectible = canCollectInvoice(invoice);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 backdrop-blur-sm p-4">
      <div className="card w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-neutral-200">
        <div className="flex items-center justify-between p-5 border-b border-neutral-200">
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

        <div className="p-5 space-y-5">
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
            <div className="flex justify-between mt-3 text-sm font-medium text-neutral-800">
              <span>
                {tab === "pending" ? "Tổng tiền cần thu" : "Tổng tiền đã thu"}
              </span>
              <span>{formatCurrency(invoice.finalAmount)}</span>
            </div>
          </section>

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
            <section>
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
              />}
              {collectible && import.meta.env.VITE_VNPAY_ENABLED === "true" && (
                <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 p-3 space-y-2">
                  <p className="text-sm font-medium text-teal-800">Thanh toán qua cổng VNPay</p>
                  <p className="text-xs text-teal-700">Tạo link để bệnh nhân thanh toán. Hệ thống tự xác nhận sau IPN, không bấm xác nhận thu tiền thủ công.</p>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={confirming}
                    onClick={onCreateVnPay}>Tạo link VNPay</button>
                  {vnPayPayment && (
                    <div className="space-y-2">
                      <a className="block text-xs text-teal-700 underline break-all" href={vnPayPayment.paymentUrl}
                        target="_blank" rel="noreferrer">Mở trang thanh toán VNPay</a>
                      <div className="flex gap-2">
                        <button type="button" className="btn btn-secondary btn-sm" onClick={async () => {
                          try { await navigator.clipboard.writeText(vnPayPayment.paymentUrl); toast.success("Đã sao chép link VNPay"); }
                          catch { toast.error("Không thể sao chép link. Hãy mở và sao chép từ thanh địa chỉ."); }
                        }}>Sao chép link</button>
                        <button type="button" className="btn btn-secondary btn-sm" disabled={confirming}
                          onClick={onCheckVnPay}>Kiểm tra trạng thái</button>
                        <button type="button" className="btn btn-secondary btn-sm" disabled={confirming}
                          onClick={onReconcileVnPay}>Đối soát VNPay</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>

        <div className="flex justify-end gap-2 p-5 border-t border-neutral-200">
          <button
            onClick={onClose}
            disabled={confirming}
            className="btn btn-secondary btn-sm"
          >
            {tab === "pending" ? "Huỷ" : "Đóng"}
          </button>
          {tab === "pending" && (
            <>
              <button type="button" onClick={onCancelInvoice} disabled={confirming} className="btn btn-danger btn-sm">
                Hủy hóa đơn
              </button>
              {collectible && <button
                type="button"
                onClick={onConfirm}
                disabled={paymentMethod === null || confirming}
                className="btn btn-primary btn-sm disabled:opacity-60"
              >
                {confirming ? "Đang xử lý..." : "Xác nhận đã nhận tiền"}
              </button>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
