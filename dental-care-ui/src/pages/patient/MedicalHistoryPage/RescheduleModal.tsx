import { useState, useEffect } from "react";
import { toast } from "sonner";
import { CalendarRange, X } from "lucide-react";
import { getRescheduleSlots, rescheduleBooking } from "../../../api/bookingApi";
import type { BookingResult, AvailableSlotItem } from "../../../api/bookingPublicApi";
import { isSlotStarted } from "../../../utils/bookingUtils";
import { toLocalIso } from "../../../utils/formatUtils";
import DialogA11y from "../../../components/shared/DialogA11y";

const fmtDate = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("vi-VN");
};

const fmtTime = (t?: string): string => t?.slice(0, 5) ?? "—";

interface RescheduleModalProps {
  booking: BookingResult;
  onClose: () => void;
  onSuccess: () => void;
}

// Modal dời lịch dùng riêng trong MedicalHistoryPage (UpcomingTab).
// Hỗ trợ suggestedDate +/- 7 ngày cho booking tái khám, hoặc bất kỳ ngày tương lai cho booking thường.
export default function RescheduleModal({ booking, onClose, onSuccess }: RescheduleModalProps) {
  const today    = new Date();
  const todayStr = toLocalIso(today);

  // Tính khung ngày cho phép chọn dựa vào suggestedDate (giờ địa phương, không đổi về UTC)
  let minDate = todayStr;
  let maxDate = "";
  if (booking.suggestedDate) {
    const suggested = new Date(booking.suggestedDate + "T00:00:00");
    const minD = new Date(suggested); minD.setDate(minD.getDate() - 7);
    const maxD = new Date(suggested); maxD.setDate(maxD.getDate() + 7);
    minDate = minD < today ? todayStr : toLocalIso(minD);
    maxDate = toLocalIso(maxD);
  }

  const [selectedDate, setSelectedDate] = useState("");
  const [slots, setSlots]               = useState<AvailableSlotItem[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [submitting, setSubmitting]     = useState(false);

  // Bệnh nhân đổi ngày: xoá slot cũ và bật loading ngay trong handler, effect bên dưới chỉ gọi API
  const handleDateChange = (date: string) => {
    setSelectedDate(date);
    setSlots([]);
    setSelectedSlotId("");
    setLoadingSlots(Boolean(date));
  };

  // Khi bệnh nhân chọn ngày, gọi API lấy danh sách slot khả dụng; bỏ kết quả của ngày đã bị đổi
  useEffect(() => {
    if (!selectedDate) return;
    let cancelled = false;
    getRescheduleSlots(booking.bookingId, selectedDate)
      .then(res => { if (!cancelled) setSlots(res.data.data); })
      .catch(() => { if (!cancelled) toast.error("Không thể tải slot, vui lòng thử lại"); })
      .finally(() => { if (!cancelled) setLoadingSlots(false); });
    return () => { cancelled = true; };
  }, [selectedDate, booking.bookingId]);

  const handleReschedule = async () => {
    if (!selectedSlotId) {
      toast.error("Vui lòng chọn một slot giờ khám");
      return;
    }
    setSubmitting(true);
    try {
      await rescheduleBooking(booking.bookingId, { newDoctorScheduleId: selectedSlotId });
      toast.success("Dời lịch thành công");
      onSuccess();
    } catch {
      toast.error("Không thể dời lịch, slot có thể đã hết chỗ");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <DialogA11y onClose={onClose} />
      <div className="card w-full max-w-md p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-dental-700">
            <CalendarRange size={18} />
            <h2 className="text-base font-medium">Dời lịch khám</h2>
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600">
            <X size={18} />
          </button>
        </div>

        {/* Thông tin lịch hẹn hiện tại */}
        <div className="bg-neutral-50 rounded-xl border border-neutral-200 px-4 py-3 space-y-1">
          <p className="text-sm font-medium text-neutral-700">{booking.bookingCode}</p>
          <p className="text-xs text-neutral-500">
            Hiện tại: {fmtDate(booking.workDate)} &middot; {fmtTime(booking.startTime)}
          </p>
          {booking.suggestedDate && (
            <p className="text-xs text-dental-700">
              Ngày tái khám đề xuất: {fmtDate(booking.suggestedDate)} (có thể dời trong +/- 7 ngày)
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-neutral-700">Chọn ngày mới</label>
          <input
            type="date"
            className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-dental-400"
            min={minDate}
            max={maxDate || undefined}
            value={selectedDate}
            onChange={e => handleDateChange(e.target.value)}
          />
        </div>

        {selectedDate && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-neutral-700">Chọn khung giờ khám</p>
            {loadingSlots && (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-10 bg-neutral-100 rounded-xl animate-pulse" />
                ))}
              </div>
            )}
            {!loadingSlots && slots.length === 0 && (
              <p className="text-sm text-neutral-400 text-center py-4">
                Không có slot khả dụng vào ngày này
              </p>
            )}
            {!loadingSlots && slots.map(slot => {
              // Slot đã qua giờ tô xám, không cho chọn
              const isPast = isSlotStarted(slot.workDate, slot.startTime);
              return (
              <button
                key={slot.doctorScheduleId}
                type="button"
                disabled={isPast}
                onClick={() => !isPast && setSelectedSlotId(slot.doctorScheduleId)}
                className={[
                  "w-full flex items-center justify-between px-4 py-2.5 rounded-xl border text-sm transition-colors",
                  isPast
                    ? "border-neutral-200 bg-neutral-50 text-neutral-400 opacity-50 cursor-not-allowed"
                    : selectedSlotId === slot.doctorScheduleId
                      ? "border-dental-500 bg-dental-50 text-dental-700"
                      : "border-neutral-200 hover:border-dental-300 text-neutral-700",
                ].join(" ")}
              >
                <span className="font-medium">
                  {fmtTime(slot.startTime)}
                </span>
                <span className="text-xs text-neutral-500">
                  {isPast ? "Đã qua giờ" : <>{slot.doctorName} &middot; Còn {slot.remainingSlots} chỗ</>}
                </span>
              </button>
              );
            })}
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <button className="btn btn-secondary flex-1" onClick={onClose} disabled={submitting}>
            Hủy bỏ
          </button>
          <button
            className="btn btn-primary flex-1"
            onClick={handleReschedule}
            disabled={submitting || !selectedSlotId}
          >
            {submitting ? "Đang dời lịch..." : "Xác nhận dời lịch"}
          </button>
        </div>
      </div>
    </div>
  );
}
