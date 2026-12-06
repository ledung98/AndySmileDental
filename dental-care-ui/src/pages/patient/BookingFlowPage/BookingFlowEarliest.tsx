import { useEffect, useState } from "react";
import { Zap } from "lucide-react";
import { toast } from "sonner";
import { getPublicAvailability, getPublicSlots } from "../../../api/bookingPublicApi";
import type { AvailableSlotItem, DentalServiceItem } from "../../../api/bookingPublicApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import { isSlotStarted } from "../../../utils/bookingUtils";
import { addDays, dowShort, fmtDayMonth, todayLocalIso } from "./bookingFlowDates";

interface EarliestProps {
  service: DentalServiceItem;
  onPick: (slot: AvailableSlotItem) => void;
}

const SUGGEST_COUNT = 3;
// Số ngày tới dò tìm giờ trống sớm nhất
const SEARCH_DAYS = 30;

// Nút "Đặt giờ sớm nhất": đề xuất 3 giờ trống sớm nhất của mọi bác sĩ thuộc dịch vụ, chọn một thì sang bước xác nhận
export default function BookingFlowEarliest({ service, onPick }: EarliestProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [options, setOptions] = useState<AvailableSlotItem[] | null>(null);

  // Đổi dịch vụ thì bỏ gợi ý cũ, tránh hiện giờ của dịch vụ khác
  const [shownServiceId, setShownServiceId] = useState(service.serviceId);
  if (shownServiceId !== service.serviceId) {
    setShownServiceId(service.serviceId);
    setOpen(false);
    setOptions(null);
  }

  // Khi mở: lấy các ngày còn lịch, rồi gom giờ trống theo thứ tự thời gian cho tới khi đủ 3
  useEffect(() => {
    if (!open || options !== null) return;
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      try {
        const today = todayLocalIso();
        const summary = (await getPublicAvailability(service.serviceId, today, addDays(today, SEARCH_DAYS - 1))).data.data;
        const picked: AvailableSlotItem[] = [];
        for (const day of summary.days) {
          if (picked.length >= SUGGEST_COUNT) break;
          const slots = (await getPublicSlots(service.serviceId, day.workDate)).data.data;
          const bookable = slots
            .filter((s) => s.remainingSlots > 0 && !isSlotStarted(s.workDate, s.startTime))
            .sort((a, b) => a.startTime.localeCompare(b.startTime));
          for (const slot of bookable) {
            if (picked.length < SUGGEST_COUNT) picked.push(slot);
          }
        }
        if (!cancelled) setOptions(picked);
      } catch (err) {
        if (!cancelled) {
          toast.error(getErrorMessage(err, "Không thể tìm giờ khám sớm nhất"));
          setOpen(false);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void run();
    return () => { cancelled = true; };
  }, [open, options, service.serviceId]);

  return (
    <div className="space-y-2.5">
      <button
        type="button"
        className="btn btn-primary text-sm min-h-10"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Zap size={14} aria-hidden="true" />
        Đặt giờ sớm nhất
      </button>

      {open && (
        <div className="rounded-2xl border border-brand/15 bg-brand-soft/60 p-3">
          {loading || options === null ? (
            <p className="text-xs text-muted" role="status">Đang tìm giờ khám sớm nhất...</p>
          ) : options.length === 0 ? (
            <p className="text-xs text-muted">Chưa có giờ khám trống trong {SEARCH_DAYS} ngày tới.</p>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted">Chọn một giờ để sang bước xác nhận</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {options.map((slot) => (
                  <button
                    key={slot.doctorScheduleId}
                    type="button"
                    onClick={() => onPick(slot)}
                    className="rounded-xl border border-line bg-surface-raised hover:border-brand/40 hover:bg-brand-soft/50 px-3 py-2.5 text-left min-h-14 transition-colors"
                  >
                    <span className="block text-sm font-semibold text-ink tabular-nums">
                      {slot.startTime.slice(0, 5)}, {dowShort(slot.workDate)} {fmtDayMonth(slot.workDate)}
                    </span>
                    <span className="block text-xs text-muted mt-0.5 truncate">
                      {slot.doctorName} · còn {slot.remainingSlots} chỗ
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
