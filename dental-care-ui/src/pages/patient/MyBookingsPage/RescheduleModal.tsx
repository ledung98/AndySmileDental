import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { AlertCircle } from "lucide-react";
import { getRescheduleSlots } from "../../../api/bookingApi";
import type { BookingResult, AvailableSlotItem } from "../../../api/bookingPublicApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import { isSlotStarted } from "../../../utils/bookingUtils";
import { toLocalIso } from "../../../utils/formatUtils";
import { runAfterEffect } from "../../../hooks/useAutoLoad";
import { addDays, diffDays, dowShort, fmtDayMonth } from "../BookingFlowPage/bookingFlowDates";
import DialogA11y from "../../../components/shared/DialogA11y";

// Tính min/max date cho input dời lịch theo giờ địa phương (không dùng toISOString vì lệch 1 ngày ở UTC+7).
// Nếu có suggestedDate (booking tái khám): cho phép chọn trong suggested +/- 7 ngày, không sớm hơn ngày mai.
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
      min: toLocalIso(minD < tomorrow ? tomorrow : minD),
      max: toLocalIso(maxD),
    };
  }

  const maxD = new Date(tomorrow);
  maxD.setDate(maxD.getDate() + 30);
  return { min: toLocalIso(tomorrow), max: toLocalIso(maxD) };
}

const fmtDateShort = (iso: string): string => {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("vi-VN");
};

const fmtTime = (t?: string): string => t?.slice(0, 5) ?? "";

// Khoảng ngày tối đa được đếm sẵn số khung (khoảng tái khám +/- 7 là 15 ngày); dài hơn thì chỉ tải ngày đang chọn
const MAX_COUNT_DAYS = 15;

const countOpen = (items: AvailableSlotItem[]) =>
  items.filter((s) => s.remainingSlots > 0 && !isSlotStarted(s.workDate, s.startTime)).length;

interface RescheduleModalProps {
  booking: BookingResult;
  submitting: boolean;
  onConfirm: (newScheduleId: string) => void;
  onClose: () => void;
}

// Modal dời lịch hoặc chọn giờ tái khám lần đầu (booking chưa gắn slot, trạng thái 8):
// bệnh nhân chọn ngày, hệ thống hiện khung giờ của bác sĩ phụ trách, bệnh nhân chọn rồi xác nhận
export default function RescheduleModal({ booking, submitting, onConfirm, onClose }: RescheduleModalProps) {
  const { min, max } = getRescheduleDateRange(booking.suggestedDate ?? undefined);
  const isFirstPick = !booking.doctorScheduleId;
  // Ngày mặc định: ngày gợi ý nếu còn trong khoảng cho phép, nếu không thì ngày sớm nhất được chọn
  const initialDate = booking.suggestedDate && booking.suggestedDate >= min ? booking.suggestedDate : min;
  const [selectedDate, setSelectedDate] = useState(initialDate);
  // Mọi ngày từ min đến max để hiện thành dải nút bấm thay cho ô chọn ngày
  const windowDays: string[] = [];
  for (let d = min; d <= max && windowDays.length < 62; d = addDays(d, 1)) windowDays.push(d);
  const [slots, setSlots] = useState<AvailableSlotItem[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  // Số khung còn trống từng ngày trong khoảng, để bệnh nhân không phải bấm thử từng ngày
  const [dayCounts, setDayCounts] = useState<Record<string, number> | null>(null);
  const userPickedRef = useRef(false);
  const countable = windowDays.length <= MAX_COUNT_DAYS;
  const windowKey = `${min}|${max}`;

  useEffect(() => {
    if (!countable) return;
    let cancelled = false;
    const [from, to] = windowKey.split("|");
    const days: string[] = [];
    for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
    Promise.all(days.map((d) =>
      getRescheduleSlots(booking.bookingId, d)
        .then((res) => [d, countOpen(res.data.data)] as const)
        .catch(() => [d, -1] as const),
    )).then((pairs) => {
      if (cancelled) return;
      const counts = Object.fromEntries(pairs);
      setDayCounts(counts);
      // Ngày mặc định hết khung: chuyển sang ngày còn khung gần ngày bác sĩ hẹn nhất, trừ khi bệnh nhân đã tự chọn
      if (!userPickedRef.current) {
        setSelectedDate((current) => {
          if (counts[current] !== 0) return current;
          const anchor = booking.suggestedDate ?? current;
          const open = days.filter((d) => counts[d] > 0)
            .sort((a, b) => Math.abs(diffDays(anchor, a)) - Math.abs(diffDays(anchor, b)));
          return open[0] ?? current;
        });
      }
    });
    return () => { cancelled = true; };
  }, [countable, windowKey, booking.bookingId, booking.suggestedDate]);

  // Tải danh sách slot khả dụng mỗi khi bệnh nhân đổi ngày
  const loadSlots = useCallback(async (date: string) => {
    setLoadingSlots(true);
    setSelectedSlotId(null);
    try {
      const res = await getRescheduleSlots(booking.bookingId, date);
      setSlots(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải danh sách khung giờ"));
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, [booking.bookingId, setSelectedSlotId]);

  useEffect(() => {
    if (!selectedDate) return;
    return runAfterEffect(() => { void loadSlots(selectedDate); });
  }, [selectedDate, loadSlots]);

  const title = isFirstPick ? "Chọn giờ tái khám" : "Dời lịch tái khám";

  // Portal ra body: khung trang có transform (animate-pageIn) làm position fixed bị gò vào vùng nội dung
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <DialogA11y onClose={onClose} />
      <div className="bg-surface-raised rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div>
          <h2 className="text-base font-medium text-neutral-800">{title}</h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Mã lịch hẹn: {booking.bookingCode}
            {booking.doctorName ? ` · ${booking.doctorName}` : ""}
          </p>
        </div>

        <div className="flex items-start gap-2 bg-dental-50 border border-dental-100 rounded-xl px-3 py-2">
          <AlertCircle size={14} className="text-dental-600 shrink-0 mt-0.5" />
          <p className="text-xs text-dental-800">
            {booking.suggestedDate ? (
              <>
                Bác sĩ hẹn tái khám khoảng{" "}
                <span className="font-medium">{fmtDateShort(booking.suggestedDate)}</span>.
                Bạn có thể chọn từ{" "}
                <span className="font-medium">{fmtDateShort(min)}</span> đến{" "}
                <span className="font-medium">{fmtDateShort(max)}</span>.
              </>
            ) : (
              <>Chọn ngày mới trong vòng 30 ngày tới.</>
            )}
          </p>
        </div>

        {/* Dải ngày trong khoảng cho phép (tối đa 15 ngày quanh ngày gợi ý): ghi số khung trống, ngày hết khung bị khoá */}
        <div role="group" aria-labelledby="reschedule-date-label">
          <p id="reschedule-date-label" className="form-label">Chọn ngày khám</p>
          <div className="grid grid-cols-5 sm:grid-cols-7 gap-1.5">
            {windowDays.map(iso => {
              const selected = iso === selectedDate;
              const suggested = iso === booking.suggestedDate;
              // -1: không tải được số khung ngày đó, vẫn cho bấm để xem
              const count = dayCounts ? dayCounts[iso] : undefined;
              const empty = count === 0;
              return (
                <button
                  key={iso}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`${fmtDateShort(iso)}${suggested ? ", ngày bác sĩ hẹn" : ""}${
                    count === undefined || count < 0 ? "" : empty ? ", hết khung" : `, ${count} khung trống`}`}
                  disabled={empty && !selected}
                  onClick={() => { userPickedRef.current = true; setSelectedDate(iso); }}
                  className={[
                    "rounded-xl border py-1.5 flex flex-col items-center min-h-14 transition-colors",
                    selected
                      ? "border-dental-500 bg-dental-50 text-dental-800 dark:bg-dental-500/15 dark:text-dental-100"
                      : empty
                        ? "border-neutral-100 bg-neutral-50 text-neutral-400 cursor-not-allowed"
                        : "border-neutral-200 text-neutral-700 hover:border-dental-300",
                  ].join(" ")}
                >
                  <span className="text-[11px] font-medium">{dowShort(iso)}</span>
                  <span className="text-sm font-semibold tabular-nums">{fmtDayMonth(iso)}</span>
                  {suggested ? (
                    <span className="text-[9px] text-dental-700 dark:text-dental-200">Bác sĩ hẹn</span>
                  ) : count !== undefined && count >= 0 ? (
                    <span className={`text-[9px] tabular-nums ${empty ? "" : "text-dental-700 dark:text-dental-200"}`}>
                      {empty ? "Hết" : `${count} khung`}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div role="group" aria-labelledby="reschedule-slot-label">
          <p id="reschedule-slot-label" className="form-label">Chọn khung giờ</p>
          {loadingSlots && (
            <div className="grid grid-cols-2 gap-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-12 bg-neutral-100 rounded-xl animate-pulse" />
              ))}
            </div>
          )}
          {!loadingSlots && slots.length === 0 && (
            <p className="text-sm text-neutral-500 text-center py-4">
              {dayCounts && Object.values(dayCounts).every((c) => c === 0)
                ? "Bác sĩ chưa mở khung giờ nào trong khoảng này. Vui lòng liên hệ phòng khám để được xếp lịch."
                : "Bác sĩ chưa có khung giờ trống trong ngày này. Thử ngày khác trong khoảng cho phép."}
            </p>
          )}
          {!loadingSlots && slots.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {slots.map(slot => {
                // Slot đã qua giờ tô xám, không cho chọn
                const isPast = isSlotStarted(slot.workDate, slot.startTime);
                const selected = selectedSlotId === slot.doctorScheduleId;
                return (
                  <button
                    key={slot.doctorScheduleId}
                    type="button"
                    disabled={isPast}
                    aria-pressed={selected}
                    onClick={() => !isPast && setSelectedSlotId(slot.doctorScheduleId)}
                    className={[
                      "rounded-xl border px-3 py-2 text-left transition-colors min-h-11",
                      isPast
                        ? "border-neutral-200 bg-neutral-50 opacity-50 cursor-not-allowed"
                        : selected
                          ? "border-dental-500 bg-dental-50"
                          : "border-neutral-200 hover:border-dental-300",
                    ].join(" ")}
                  >
                    <p className="text-xs font-medium text-neutral-700">
                      {fmtTime(slot.startTime)}
                    </p>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      {isPast ? "Đã qua giờ" : `${slot.remainingSlots} chỗ còn trống`}
                    </p>
                    {slot.roomName && (
                      <p className="text-xs text-neutral-500">{slot.roomName}</p>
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
            {submitting ? "Đang lưu..." : isFirstPick ? "Xác nhận giờ tái khám" : "Xác nhận dời lịch"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
