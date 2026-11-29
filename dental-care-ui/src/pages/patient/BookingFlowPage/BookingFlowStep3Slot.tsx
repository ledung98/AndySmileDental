import { useState } from "react";
import { ChevronLeft, Clock } from "lucide-react";
import type { AvailableSlotItem, DentalServiceItem } from "../../../api/bookingPublicApi";
import { isSlotStarted } from "../../../utils/bookingUtils";
import BookingFlowDatePicker from "./BookingFlowDatePicker";
import { BookingFlowCardSkeleton } from "./BookingFlowStepBar";
import { fmtTimeRange } from "./bookingFlowDates";

interface Step3SlotProps {
  service: DentalServiceItem;
  doctorId: string | null;
  doctorName: string | null;
  workDate: string;
  onDateChange: (date: string) => void;
  loading: boolean;
  slots: AvailableSlotItem[];
  selectedSlotId: string | null;
  onSelectSlot: (slot: AvailableSlotItem) => void;
  onBack: () => void;
}

// Nhóm khung theo buổi trong ngày
const SESSIONS = [
  { name: "Buổi sáng", match: (h: number) => h < 12 },
  { name: "Buổi chiều", match: (h: number) => h >= 12 && h < 17 },
  { name: "Buổi tối", match: (h: number) => h >= 17 },
];

// Bước "Khung giờ" theo canvas: đổi ngày ngay tại chỗ, ẩn khung đã qua, mỗi khung ghi giờ bắt đầu đến kết thúc
export default function BookingFlowStep3Slot({
  service,
  doctorId,
  doctorName,
  workDate,
  onDateChange,
  loading,
  slots,
  selectedSlotId,
  onSelectSlot,
  onBack,
}: Step3SlotProps) {
  const [showPast, setShowPast] = useState(false);
  const pastCount = slots.filter((s) => isSlotStarted(s.workDate, s.startTime)).length;
  const visible = slots.filter((s) => showPast || !isSlotStarted(s.workDate, s.startTime));
  const anyDoctor = doctorId === null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-medium text-neutral-800">Chọn ngày và khung giờ</h2>
        <p className="text-sm text-neutral-500 mt-0.5">
          {service.serviceName}
          {service.durationMinutes ? ` · ${service.durationMinutes} phút` : ""}
          {doctorName ? ` · ${doctorName}` : ""}
        </p>
      </div>

      <BookingFlowDatePicker
        serviceId={service.serviceId}
        doctorStaffId={doctorId}
        value={workDate}
        onChange={onDateChange}
        autoSelectEarliest
      />

      {loading ? (
        <BookingFlowCardSkeleton count={2} />
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-8 px-4 text-center">
          <Clock size={18} className="text-neutral-400 mx-auto mb-2" aria-hidden="true" />
          <p className="text-sm font-medium text-neutral-600">Ngày này không còn khung giờ trống</p>
          <p className="text-xs text-neutral-500 mt-1">Chọn ngày khác có ghi số khung trên dải ngày phía trên.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {SESSIONS.map((session) => {
            const list = visible.filter((s) => session.match(parseInt(s.startTime.slice(0, 2), 10)));
            if (list.length === 0) return null;
            return (
              <div key={session.name} role="group" aria-label={session.name} className="space-y-2.5">
                <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">{session.name}</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {list.map((slot) => {
                    const past = isSlotStarted(slot.workDate, slot.startTime);
                    const selected = slot.doctorScheduleId === selectedSlotId;
                    const low = slot.remainingSlots <= 2;
                    return (
                      <button
                        key={slot.doctorScheduleId}
                        type="button"
                        disabled={past}
                        aria-pressed={selected}
                        onClick={() => onSelectSlot(slot)}
                        className={[
                          "rounded-xl border px-3 py-2.5 text-left min-h-14 transition-colors",
                          past
                            ? "border-neutral-100 bg-neutral-50 text-neutral-400 cursor-not-allowed"
                            : selected
                              ? "border-dental-500 bg-dental-50 dark:bg-dental-500/15"
                              : "border-neutral-200 bg-white hover:border-dental-300 hover:bg-dental-50/50 dark:hover:bg-dental-500/10",
                        ].join(" ")}
                      >
                        <span className="block text-sm font-semibold text-neutral-800 tabular-nums">
                          {fmtTimeRange(slot.startTime, slot.endTime, service.durationMinutes)}
                        </span>
                        <span
                          className={`block text-xs mt-0.5 ${
                            past ? "" : low ? "text-amber-700 dark:text-amber-300" : "text-neutral-500"
                          }`}
                        >
                          {past ? "Đã qua giờ" : `Còn ${slot.remainingSlots} chỗ`}
                          {anyDoctor && !past ? ` · ${slot.doctorName}` : ""}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {pastCount > 0 && (
            <button
              type="button"
              className="text-xs text-dental-700 dark:text-dental-200 underline underline-offset-2"
              onClick={() => setShowPast(!showPast)}
            >
              {showPast ? "Ẩn khung giờ đã qua" : `Hiện ${pastCount} khung giờ đã qua trong ngày`}
            </button>
          )}
        </div>
      )}

      <button type="button" className="btn btn-secondary text-sm" onClick={onBack}>
        <ChevronLeft size={14} /> Quay lại
      </button>
    </div>
  );
}
