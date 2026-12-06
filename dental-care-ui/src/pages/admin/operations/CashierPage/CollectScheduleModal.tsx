// Modal thu kỳ trả góp — hiển thị thông tin kỳ cần thu, chọn phương thức, xác nhận
import PaymentMethodPicker, { type OfflinePaymentChannel } from "../../../../components/ui/PaymentMethodPicker";
import { formatCurrency, formatDate } from "../../../../utils/formatUtils";
import { buildVietQRUrl } from "../../../../api/invoiceApi";
import type {
  TreatmentPlanSummary,
  PaymentScheduleItem,
} from "../../../../api/cashierApi";
import { planTypeLabel } from "./cashierUtils";
import DialogA11y from "../../../../components/shared/DialogA11y";

interface Props {
  plan: TreatmentPlanSummary;
  schedule: PaymentScheduleItem;
  paymentMethod: OfflinePaymentChannel | null;
  confirming: boolean;
  onPaymentMethodChange: (v: OfflinePaymentChannel | null) => void;
  onConfirm: () => void;
  onClose: () => void;
}

export default function CollectScheduleModal({
  plan,
  schedule,
  paymentMethod,
  confirming,
  onPaymentMethodChange,
  onConfirm,
  onClose,
}: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 backdrop-blur-sm p-4">
      <DialogA11y onClose={onClose} />
      <div className="card w-full max-w-lg rounded-2xl border border-line">
        <div className="flex items-center justify-between p-5 border-b border-line">
          <div>
            <h2 className="text-lg font-medium text-ink">
              Thu kỳ thanh toán
            </h2>
            <p className="text-sm text-muted mt-0.5">
              {plan.patientName} · {planTypeLabel(plan.planType)} ·{" "}
              {plan.planTitle}
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={confirming}
            className="btn btn-secondary btn-sm w-8 h-8 flex items-center justify-center"
          >✕</button>
        </div>

        <div className="p-5 space-y-5">
          {/* Thông tin kỳ cần thu — hiển thị tổng quan tiến độ */}
          <section className="bg-surface-subtle rounded-xl p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted">Kỳ thanh toán</span>
              <span className="font-medium text-ink">
                {schedule.sessionLabel}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Hạn nộp</span>
              <span
                className={
                  schedule.status === 2
                    ? "text-danger font-medium"
                    : "text-ink"
                }
              >
                {formatDate(schedule.dueDate)}
                {schedule.status === 2 && " (Quá hạn)"}
              </span>
            </div>
            <div className="flex justify-between border-t border-line pt-2">
              <span className="text-muted">Tổng kế hoạch</span>
              <span className="text-ink">
                {formatCurrency(plan.totalAmount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Đã thanh toán</span>
              <span className="text-brand">
                {formatCurrency(plan.amountPaid)}
              </span>
            </div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-medium">
              <span className="text-ink">Số tiền kỳ này</span>
              <span className="text-brand">
                {formatCurrency(schedule.amount)}
              </span>
            </div>
          </section>

          {/* Chọn phương thức thanh toán */}
          <section>
            <h3 className="form-label mb-2">Phương thức thanh toán</h3>
            <PaymentMethodPicker
              value={paymentMethod}
              onChange={onPaymentMethodChange}
              amount={schedule.amount}
              bookingRef={schedule.sessionLabel}
              buildQrUrl={buildVietQRUrl}
            />
          </section>
        </div>

        <div className="flex justify-end gap-2 p-5 border-t border-line">
          <button
            onClick={onClose}
            disabled={confirming}
            className="btn btn-secondary btn-sm"
          >
            Huỷ
          </button>
          <button
            onClick={onConfirm}
            disabled={paymentMethod === null || confirming}
            className="btn btn-primary btn-sm disabled:opacity-60"
          >
            {confirming ? "Đang xử lý…" : "Xác nhận đã thu"}
          </button>
        </div>
      </div>
    </div>
  );
}
