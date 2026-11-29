import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, X } from "lucide-react";
import { patientCancelBooking } from "../../../api/bookingApi";
import type { BookingResult } from "../../../api/bookingPublicApi";
import DialogA11y from "../../../components/shared/DialogA11y";

const fmtDate = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("vi-VN");
};

const fmtTime = (t?: string): string => t?.slice(0, 5) ?? "—";

interface CancelModalProps {
  booking: BookingResult;
  onClose: () => void;
  onSuccess: () => void;
}

// Modal xác nhận hủy lịch hẹn, dùng riêng trong MedicalHistoryPage (UpcomingTab)
export default function CancelModal({ booking, onClose, onSuccess }: CancelModalProps) {
  const [reason, setReason]       = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleCancel = async () => {
    if (!reason.trim()) {
      toast.error("Vui lòng nhập lý do hủy lịch");
      return;
    }
    setSubmitting(true);
    try {
      await patientCancelBooking(booking.bookingId, { cancelReason: reason.trim() });
      toast.success("Hủy lịch thành công");
      onSuccess();
    } catch {
      toast.error("Không thể hủy lịch, vui lòng thử lại");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <DialogA11y onClose={onClose} />
      <div className="card w-full max-w-md p-6 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-red-600">
            <AlertTriangle size={18} />
            <h2 className="text-base font-medium">Hủy lịch hẹn</h2>
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600">
            <X size={18} />
          </button>
        </div>

        {/* Thông tin lịch hẹn đang bị hủy */}
        <div className="bg-neutral-50 rounded-xl border border-neutral-200 px-4 py-3 space-y-1">
          <p className="text-sm font-medium text-neutral-700">{booking.bookingCode}</p>
          <p className="text-xs text-neutral-500">
            {fmtDate(booking.workDate)} &middot; {fmtTime(booking.startTime)}
          </p>
          <p className="text-xs text-neutral-500">{booking.serviceName}</p>
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-neutral-700">Lý do hủy *</label>
          <textarea
            className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:border-dental-400"
            rows={3}
            placeholder="Nhập lý do bạn hủy lịch..."
            value={reason}
            onChange={e => setReason(e.target.value)}
            maxLength={300}
          />
          <p className="text-xs text-neutral-400 text-right">{reason.length}/300</p>
        </div>

        <div className="flex gap-2 pt-1">
          <button className="btn btn-secondary flex-1" onClick={onClose} disabled={submitting}>
            Giữ nguyên
          </button>
          <button
            className="btn flex-1 bg-red-500 hover:bg-red-600 text-white rounded-xl"
            onClick={handleCancel}
            disabled={submitting}
          >
            {submitting ? "Đang hủy..." : "Xác nhận hủy"}
          </button>
        </div>
      </div>
    </div>
  );
}
