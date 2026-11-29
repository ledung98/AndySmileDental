import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { AlertCircle } from "lucide-react";
import { getRescheduleSlots } from "../../../api/bookingApi";
import type { BookingResult, AvailableSlotItem } from "../../../api/bookingPublicApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import { isSlotStarted } from "../../../utils/bookingUtils";
import DialogA11y from "../../../components/shared/DialogA11y";

// Tính min/max date cho input dời lịch.
// Nếu có suggestedDate (booking tái khám): cho phép chọn trong suggested +/- 7 ngày.
// Nếu không có (booking thường): cho phép chọn từ ngày mai đến 30 ngày tới.
function getRescheduleDateRange(suggestedDate?: string): { min: string; max: string } {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);

  if (suggestedDate) {
    const suggested = new Date(suggestedDate + "T00:00:00");
    const minD = new Date(suggested); minD.setDate(minD.getDate() - 7);
    const maxD = new Date(suggested); maxD.setDate(maxD.getDate() + 7);
    return {
      min: (minD < tomorrow ? tomorrow : minD).toISOString().slice(0, 10),
      max: maxD.toISOString().slice(0, 10),
    };
  }

  const maxD = new Date(tomorrow);
  maxD.setDate(maxD.getDate() + 30);
  return {
    min: tomorrow.toISOString().slice(0, 10),
    max: maxD.toISOString().slice(0, 10),
  };
}

const fmtDateShort = (iso: string): string => {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("vi-VN");
};

const fmtTime = (t?: string): string => t?.slice(0, 5) ?? "";

interface RescheduleModalProps {
  booking: BookingResult;
  submitting: boolean;
  onConfirm: (newScheduleId: string) => void;
  onClose: () => void;
}

// Modal dời lịch: bệnh nhân chọn ngày -> hệ thống hiện grid slot 30 phút -> bệnh nhân chọn slot -> confirm
export default function RescheduleModal({ booking, submitting, onConfirm, onClose }: RescheduleModalProps) {
  const { min, max } = getRescheduleDateRange(booking.suggestedDate ?? undefined);
  const [selectedDate, setSelectedDate] = useState(booking.suggestedDate ?? min);
  const [slots, setSlots] = useState<AvailableSlotItem[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);

  // Tải danh sách slot khả dụng mỗi khi bệnh nhân đổi ngày
  const loadSlots = useCallback(async (date: string) => {
    setLoadingSlots(true);
    setSelectedSlotId(null);
    try {
      const res = await getRescheduleSlots(booking.bookingId, date);
      setSlots(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải danh sách slot"));
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, [booking.bookingId]);

  useEffect(() => { loadSlots(selectedDate); }, [selectedDate, loadSlots]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <DialogA11y onClose={onClose} />
      <div className="bg-surface-raised rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div>
          <h2 className="text-base font-medium text-neutral-800">Dời lịch tái khám</h2>
          <p className="text-xs text-neutral-500 mt-0.5">Mã lịch hẹn: {booking.bookingCode}</p>
        </div>

        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          <AlertCircle size={14} className="text-amber-400 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700">
            {booking.suggestedDate ? (
              <>
                Ngày tái khám gợi ý:{" "}
                <span className="font-medium">{fmtDateShort(booking.suggestedDate)}</span>.
                Bạn có thể chọn trong khoảng{" "}
                <span className="font-medium">{fmtDateShort(min)}</span> đến{" "}
                <span className="font-medium">{fmtDateShort(max)}</span>.
              </>
            ) : (
              <>Chọn ngày mới trong vòng 30 ngày tới. Lưu ý chỉ có thể dời lịch trước ít nhất 1 ngày so với ngày hẹn hiện tại.</>
            )}
          </p>
        </div>

        <div>
          <label className="form-label">Chọn ngày khám mới</label>
          <input
            type="date"
            className="form-input w-full"
            min={min}
            max={max}
            value={selectedDate}
            onChange={e => setSelectedDate(e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">Chọn khung giờ</label>
          {loadingSlots && (
            <div className="grid grid-cols-2 gap-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-12 bg-neutral-100 rounded-xl animate-pulse" />
              ))}
            </div>
          )}
          {!loadingSlots && slots.length === 0 && (
            <p className="text-sm text-neutral-400 text-center py-4">
              Không có slot khả dụng trong ngày này
            </p>
          )}
          {!loadingSlots && slots.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {slots.map(slot => {
                // Slot đã qua giờ tô xám, không cho chọn
                const isPast = isSlotStarted(slot.workDate, slot.startTime);
                return (
                <button
                  key={slot.doctorScheduleId}
                  type="button"
                  disabled={isPast}
                  onClick={() => !isPast && setSelectedSlotId(slot.doctorScheduleId)}
                  className={[
                    "rounded-xl border px-3 py-2 text-left transition-colors",
                    isPast
                      ? "border-neutral-200 bg-neutral-50 opacity-50 cursor-not-allowed"
                      : selectedSlotId === slot.doctorScheduleId
                        ? "border-teal-500 bg-teal-50"
                        : "border-neutral-200 hover:border-teal-300",
                  ].join(" ")}
                >
                  <p className="text-xs font-medium text-neutral-700">
                    {fmtTime(slot.startTime)}
                  </p>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    {isPast ? "Đã qua giờ" : `${slot.remainingSlots} chỗ còn trống`}
                  </p>
                  {slot.roomName && (
                    <p className="text-xs text-neutral-400">{slot.roomName}</p>
                  )}
                </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Quay lại
          </button>
          <button
            className="btn btn-primary"
            onClick={() => selectedSlotId && onConfirm(selectedSlotId)}
            disabled={submitting || !selectedSlotId}
          >
            {submitting ? "Đang dời lịch..." : "Xác nhận dời lịch"}
          </button>
        </div>
      </div>
    </div>
  );
}
