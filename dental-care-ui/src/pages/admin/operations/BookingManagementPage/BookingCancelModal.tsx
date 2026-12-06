// Modal xác nhận huỷ booking, nhập lý do và gửi lên API
import { createPortal } from "react-dom";
import type { BookingItem } from "../../../../types/booking";
import DialogA11y from "../../../../components/shared/DialogA11y";

interface BookingCancelModalProps {
  booking: BookingItem;
  cancelReason: string;
  cancelTouched: boolean;
  cancelSubmitting: boolean;
  isCancelValid: boolean;
  onReasonChange: (reason: string) => void;
  onBlur: () => void;
  onClose: () => void;
  onConfirm: () => void;
}

export default function BookingCancelModal({
  booking,
  cancelReason,
  cancelTouched,
  cancelSubmitting,
  isCancelValid,
  onReasonChange,
  onBlur,
  onClose,
  onConfirm,
}: BookingCancelModalProps) {
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-neutral-900/40 p-4 backdrop-blur-sm">
      <DialogA11y onClose={onClose} />
      <div className="card p-0 w-full max-w-md">
        <div className="flex items-center justify-between p-5 border-b border-line">
          <h2 className="text-lg font-medium text-ink">Huỷ lịch hẹn</h2>
          <button
            onClick={onClose}
            className="btn btn-secondary btn-sm w-8 h-8 flex items-center justify-center"
          >
            ✕
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-danger-soft border border-danger/25 rounded-xl p-3 text-sm text-danger">
            Bạn sắp huỷ lịch hẹn{" "}
            <span className="font-medium">{booking.bookingCode}</span> của bệnh
            nhân <span className="font-medium">{booking.patientName}</span>.
            Hành động này không thể hoàn tác.
          </div>

          <div>
            <label className="form-label mb-1 block">
              Lý do huỷ <span className="text-danger">*</span>
            </label>
            <textarea
              value={cancelReason}
              onChange={(e) => onReasonChange(e.target.value)}
              onBlur={onBlur}
              placeholder="Nhập lý do huỷ lịch hẹn..."
              rows={4}
              maxLength={500}
              className={`form-input w-full resize-none ${
                cancelTouched && !isCancelValid ? "border-danger" : ""
              }`}
            />
            <div className="flex justify-between mt-1">
              {cancelTouched && !isCancelValid ? (
                <p className="text-xs text-danger">
                  Lý do huỷ không được để trống
                </p>
              ) : (
                <span />
              )}
              <p className="text-xs text-muted ml-auto">
                {cancelReason.length}/500
              </p>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 p-5 border-t border-line">
          <button
            onClick={onClose}
            disabled={cancelSubmitting}
            className="btn btn-secondary btn-sm"
          >
            Hủy bỏ
          </button>
          <button
            onClick={onConfirm}
            disabled={cancelSubmitting}
            className="btn btn-danger btn-sm disabled:opacity-60"
          >
            {cancelSubmitting ? "Đang xử lý…" : "Xác nhận huỷ"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
