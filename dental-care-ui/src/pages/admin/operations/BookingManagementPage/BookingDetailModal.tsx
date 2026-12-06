// Modal xem chi tiết booking và điều hướng nghiệp vụ thu tiền qua trang Thu ngân.
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import type { BookingItem } from "../../../../types/booking";
import StatusBadge from "../../../../components/ui/StatusBadge";
import {
  getStatusVariant,
  getPaymentVariant,
  canCancel,
  formatDate,
  formatTime,
  formatDateTime,
} from "./bookingManagementUtils";
import DialogA11y from "../../../../components/shared/DialogA11y";

interface BookingDetailModalProps {
  booking: BookingItem;
  onClose: () => void;
  onOpenCancel: (booking: BookingItem) => void;
}

export default function BookingDetailModal({
  booking,
  onClose,
  onOpenCancel,
}: BookingDetailModalProps) {
  const navigate = useNavigate();

  const timestamps = [
    { label: "Đặt lịch lúc", value: booking.bookedAt },
    { label: "Xác nhận đến lúc", value: booking.checkedInAt },
    { label: "Bắt đầu khám lúc", value: booking.inProgressAt },
    { label: "Hoàn thành lúc", value: booking.completedAt },
    { label: "Huỷ lúc", value: booking.cancelledAt },
  ].filter((t) => t.value);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-neutral-900/40 p-4 backdrop-blur-sm">
      <DialogA11y onClose={onClose} />
      <div className="card p-0 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-line">
          <div>
            <h2 className="text-lg font-medium text-ink">
              Chi tiết lịch hẹn
            </h2>
            <p className="text-sm text-muted mt-0.5">
              {booking.bookingCode}
            </p>
          </div>
          <button
            onClick={onClose}
            className="btn btn-secondary btn-sm w-8 h-8 flex items-center justify-center"
          >
            ✕
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="flex flex-wrap gap-2">
            <StatusBadge
              label={booking.bookingStatusLabel || "—"}
              variant={getStatusVariant(booking.bookingStatus)}
            />
            <StatusBadge
              label={booking.paymentStatusLabel || "—"}
              variant={getPaymentVariant(booking.paymentStatus)}
            />
            <StatusBadge label={booking.bookingTypeLabel || "—"} variant="neutral" />
          </div>

          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="form-label">Bệnh nhân</h3>
              <button
                className="text-xs text-brand hover:text-brand hover:underline"
                onClick={() => {
                  onClose();
                  navigate(`/admin/patients/${booking.patientId}`);
                }}
              >
                Xem hồ sơ bệnh nhân →
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-muted">Họ tên</span>
                <p className="font-medium text-ink mt-0.5">
                  {booking.patientName || "—"}
                </p>
              </div>
              <div>
                <span className="text-muted">Số điện thoại</span>
                <p className="font-medium text-ink mt-0.5">
                  {booking.patientPhone || "—"}
                </p>
              </div>
            </div>
          </section>

          <section>
            <h3 className="form-label mb-2">Lịch khám</h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-muted">Bác sĩ</span>
                <p className="font-medium text-ink mt-0.5">
                  {booking.doctorName || "—"}
                </p>
              </div>
              <div>
                <span className="text-muted">Dịch vụ</span>
                <p className="font-medium text-ink mt-0.5">
                  {booking.serviceName || "—"}
                </p>
              </div>
              <div>
                <span className="text-muted">Ngày khám</span>
                <p className="font-medium text-ink mt-0.5">
                  {booking.workDate ? formatDate(booking.workDate) : "—"}
                </p>
              </div>
              <div>
                <span className="text-muted">Giờ khám</span>
                <p className="font-medium text-ink mt-0.5">
                  {booking.startTime
                    ? `${formatTime(booking.startTime)} – ${formatTime(booking.endTime)}`
                    : "—"}
                </p>
              </div>
            </div>
          </section>

          {booking.note && (
            <section>
              <h3 className="form-label mb-1">Ghi chú</h3>
              <p className="text-sm text-ink bg-surface-subtle rounded-xl p-3">
                {booking.note}
              </p>
            </section>
          )}

          {booking.cancelReason && (
            <section>
              <h3 className="form-label mb-1">Lý do huỷ</h3>
              <p className="text-sm text-danger bg-danger-soft rounded-xl p-3">
                {booking.cancelReason}
              </p>
              {booking.cancelledByName && (
                <p className="text-xs text-muted mt-1">
                  Huỷ bởi: {booking.cancelledByName}
                </p>
              )}
            </section>
          )}

          {timestamps.length > 0 && (
            <section>
              <h3 className="form-label mb-2">Thời gian</h3>
              <div className="space-y-1 text-sm">
                {timestamps.map((t) => (
                  <div key={t.label} className="flex justify-between">
                    <span className="text-muted">{t.label}</span>
                    <span className="text-ink">
                      {formatDateTime(t.value ?? null)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="flex justify-end gap-2 p-5 border-t border-line">
          {booking.paymentStatus === 0 && booking.bookingStatus === 7 && (
            <button
              onClick={() => {
                onClose();
                navigate("/admin/cashier");
              }}
              className="btn btn-primary btn-sm"
            >
              Mở quầy thu ngân
            </button>
          )}
          {canCancel(booking.bookingStatus) && (
            <button
              onClick={() => onOpenCancel(booking)}
              className="btn btn-danger btn-sm"
            >
              Huỷ lịch hẹn
            </button>
          )}
          <button onClick={onClose} className="btn btn-secondary btn-sm">
            Đóng
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
