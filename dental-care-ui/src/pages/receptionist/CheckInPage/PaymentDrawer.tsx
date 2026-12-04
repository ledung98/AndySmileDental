// Panel thu tiền trượt từ cạnh phải, mở ngay trên bảng luồng Vận hành trong ngày.
// Dùng lại PaymentMethodPicker: Tiền mặt, VietQR và VNPay (VNPay chỉ hiện khi VITE_VNPAY_ENABLED bật trên bản online).
// Khi đang chọn VNPay thì ẩn nút xác nhận thủ công, hoá đơn tự chuyển Đã thu khi VNPay báo thành công.
import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { X } from "lucide-react";
import { cancelPendingInvoice, markPaidByCashier } from "../../../api/cashierApi";
import { getReceptionistPrescription, getReceptionistPrescriptionPdf } from "../../../api/prescriptionApi";
import { buildVietQRUrl, canCollectInvoice, type InvoiceResponse } from "../../../api/invoiceApi";
import DialogA11y from "../../../components/shared/DialogA11y";
import ConfirmModal from "../../../components/shared/ConfirmModal";
import PaymentMethodPicker from "../../../components/ui/PaymentMethodPicker";
import { isOfflineChannel, isVnPaySelected, type PaymentChannel } from "../../../components/ui/paymentChannel";
import { getCommandErrorMessage, getErrorMessage } from "../../../utils/errorUtils";
import { formatCurrency } from "../../../utils/formatUtils";
import { createIdempotencyKey } from "../../../utils/idempotency";
import useAutoLoad from "../../../hooks/useAutoLoad";

interface PaymentDrawerProps {
  invoice: InvoiceResponse;
  onClose: () => void;
  // Gọi sau khi hoá đơn đã thu hoặc đã huỷ để bảng luồng tải lại
  onChanged: () => Promise<void> | void;
}

// Số phút hoá đơn đã chờ kể từ lúc tạo
const minutesWaiting = (createdAt: string) => Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 60_000));

export default function PaymentDrawer({ invoice, onClose, onChanged }: PaymentDrawerProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentChannel | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [hasPrescription, setHasPrescription] = useState(false);
  const [printingPrescription, setPrintingPrescription] = useState(false);
  const confirmKey = useRef<string | null>(null);
  const cancelKey = useRef<string | null>(null);
  const collectible = canCollectInvoice(invoice);
  const vnpayActive = collectible && isVnPaySelected(paymentMethod, invoice.invoiceId);
  const waited = minutesWaiting(invoice.createdAt);

  // Đọc đơn một lần khi mở panel, chỉ hiện nút in nếu ca có đơn.
  const loadPrescription = useCallback(async () => {
    try {
      const response = await getReceptionistPrescription(invoice.bookingId);
      setHasPrescription(response.data.data !== null);
    } catch (error) {
      toast.error(getErrorMessage(error, "Không thể kiểm tra đơn thuốc"));
    }
  }, [invoice.bookingId]);

  useAutoLoad(loadPrescription);

  // Tải PDF khi bấm in, không ảnh hưởng thao tác thu tiền.
  const handlePrintPrescription = async () => {
    if (printingPrescription) return;
    const printTab = window.open("", "_blank");
    setPrintingPrescription(true);
    try {
      const response = await getReceptionistPrescriptionPdf(invoice.bookingId);
      if (!printTab) {
        toast.error("Trình duyệt đã chặn tab in đơn thuốc. Vui lòng cho phép cửa sổ bật lên rồi thử lại.");
        return;
      }
      const url = URL.createObjectURL(response.data);
      printTab.location.href = url;
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      printTab?.close();
      toast.error(getErrorMessage(error, "Không thể tải đơn thuốc"));
    } finally {
      setPrintingPrescription(false);
    }
  };

  // Xác nhận đã nhận tiền mặt hoặc chuyển khoản, giữ khoá idempotency khi thử lại cùng hoá đơn
  const handleConfirm = async () => {
    if (!collectible) return;
    if (!isOfflineChannel(paymentMethod)) {
      toast.warning("Chọn Tiền mặt hoặc VietQR trước khi xác nhận đã nhận tiền.");
      return;
    }
    confirmKey.current ??= createIdempotencyKey();
    setBusy(true);
    try {
      await markPaidByCashier(invoice.invoiceId, confirmKey.current);
      confirmKey.current = null;
      toast.success(`Đã thu ${formatCurrency(invoice.finalAmount)} của ${invoice.patientName}.`);
      await onChanged();
      onClose();
    } catch (error) {
      toast.error(getCommandErrorMessage(error, "Xác nhận thu tiền thất bại"));
      if (getErrorMessage(error).includes("IDEMPOTENCY_KEY_REUSED")) confirmKey.current = null;
    } finally {
      setBusy(false);
    }
  };

  // Huỷ hoá đơn đang chờ thu sau khi lễ tân xác nhận trong hộp thoại
  const handleCancelInvoice = async () => {
    cancelKey.current ??= createIdempotencyKey();
    setBusy(true);
    try {
      await cancelPendingInvoice(invoice.invoiceId, cancelKey.current);
      cancelKey.current = null;
      toast.success(`Đã huỷ hoá đơn của lịch hẹn ${invoice.bookingCode}.`);
      setConfirmCancel(false);
      await onChanged();
      onClose();
    } catch (error) {
      toast.error(getCommandErrorMessage(error, "Không thể huỷ hoá đơn"));
      if (getErrorMessage(error).includes("IDEMPOTENCY_KEY_REUSED")) cancelKey.current = null;
    } finally {
      setBusy(false);
    }
  };

  // VNPay đã xác nhận hoá đơn PAID qua IPN hoặc đối soát
  const handleVnPayPaid = async () => {
    toast.success(`VNPay đã xác nhận thanh toán của ${invoice.patientName}.`);
    await onChanged();
    onClose();
  };

  // Đưa panel ra cuối body để nằm trên header và sidebar của layout
  return createPortal(
    <>
      <div className="fixed inset-0 z-[80] bg-neutral-900/40" onClick={() => !busy && onClose()} aria-hidden="true" />
      <aside aria-labelledby="payment-drawer-title" className="fixed inset-y-0 right-0 z-[90] flex w-full max-w-[520px] flex-col border-l border-neutral-200 bg-surface-raised focus:outline-none">
        <DialogA11y onClose={onClose} disableEscape={busy} panelIsParent />
        <div className="flex items-start justify-between gap-3 border-b border-neutral-100 px-6 pb-4 pt-5">
          <div className="min-w-0">
            <p className="text-[13px] text-neutral-500">{invoice.bookingCode} · {invoice.patientCode}</p>
            <h2 id="payment-drawer-title" className="mt-1 text-xl font-medium text-neutral-900">Thu tiền: {invoice.patientName}</h2>
            <span className={`mt-2 inline-block ${waited >= 60 ? "badge badge-danger" : "badge badge-neutral"}`}>Đã chờ {waited >= 1440 ? `${Math.floor(waited / 1440)} ngày` : waited >= 60 ? `${Math.floor(waited / 60)} giờ ${waited % 60} phút` : `${waited} phút`}</span>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Đóng panel thu tiền" className="btn-icon h-11! w-11! shrink-0">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
          <section aria-labelledby="payment-items-title" className="flex flex-col gap-1">
            <h3 id="payment-items-title" className="mb-1 text-sm font-medium text-neutral-900">Dịch vụ cần thu</h3>
            {invoice.items.map(item => (
              <div key={item.invoiceItemId} className="flex justify-between gap-3 border-b border-neutral-100 py-2.5 text-sm">
                <span className="min-w-0"><span className="font-medium text-neutral-800">{item.serviceName || item.description}</span> <span className="tabular-nums text-neutral-500">× {item.quantity}</span></span>
                <span className="shrink-0 tabular-nums text-neutral-800">{formatCurrency(item.subtotal)}</span>
              </div>
            ))}
            <div className="flex items-baseline justify-between pt-2">
              <span className="text-sm font-medium text-neutral-900">Cần thu</span>
              <span className="text-2xl font-medium tabular-nums text-neutral-900">{formatCurrency(invoice.finalAmount)}</span>
            </div>
          </section>

          <section aria-labelledby="payment-method-title">
            <h3 id="payment-method-title" className="mb-2 text-sm font-medium text-neutral-900">Hình thức thanh toán</h3>
            {collectible ? (
              <PaymentMethodPicker
                value={paymentMethod}
                onChange={setPaymentMethod}
                amount={invoice.finalAmount}
                bookingRef={invoice.bookingCode}
                buildQrUrl={buildVietQRUrl}
                vnpayInvoiceId={invoice.invoiceId}
                onVnPayPaid={handleVnPayPaid}
              />
            ) : (
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
                {invoice.collectionFlow === "POST_EXAM"
                  ? "Chờ bác sĩ bấm Hoàn thành ca khám trước khi thu tiền."
                  : "Chờ bác sĩ xác nhận khoản thu trước khi thu tiền."}
              </p>
            )}
            {vnpayActive && (
              <p className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-600">
                Trong lúc giao dịch VNPay còn chờ, không thu thêm bằng tiền mặt hoặc chuyển khoản để tránh thu trùng.
              </p>
            )}
          </section>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-neutral-100 px-6 py-4">
          <button type="button" onClick={() => setConfirmCancel(true)} disabled={busy} className="btn btn-danger">Huỷ hoá đơn</button>
          {hasPrescription && (
            <button type="button" onClick={() => void handlePrintPrescription()} disabled={printingPrescription} className="btn btn-secondary min-h-11">
              {printingPrescription ? "Đang tải..." : "In đơn thuốc"}
            </button>
          )}
          <span className="flex-1" />
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary">Đóng</button>
          {collectible && !vnpayActive && (
            <button type="button" onClick={handleConfirm} disabled={busy} className="btn btn-primary min-h-11">
              {busy ? "Đang xử lý..." : `Xác nhận đã thu ${formatCurrency(invoice.finalAmount)}`}
            </button>
          )}
        </div>
      </aside>
      {/* Bọc lớp z cao hơn panel để hộp xác nhận huỷ nằm trên cùng */}
      <div className="relative z-[100]">
      <ConfirmModal
        open={confirmCancel}
        title={`Huỷ hoá đơn ${invoice.bookingCode}?`}
        message={`Hoá đơn ${formatCurrency(invoice.finalAmount)} của ${invoice.patientName} sẽ bị huỷ, bác sĩ cần lập lại nếu vẫn thu tiền.`}
        confirmLabel="Huỷ hoá đơn"
        cancelLabel="Giữ hoá đơn"
        confirmVariant="danger"
        submitting={busy}
        onConfirm={handleCancelInvoice}
        onCancel={() => setConfirmCancel(false)}
      />
      </div>
    </>,
    document.body,
  );
}
