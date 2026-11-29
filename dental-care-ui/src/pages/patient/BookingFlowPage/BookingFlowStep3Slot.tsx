import { Clock, ChevronLeft } from "lucide-react";
import type { AvailableSlotItem } from "../../../api/bookingPublicApi";
import { fmtTime } from "./bookingFlowConstants";
import { isSlotStarted } from "../../../utils/bookingUtils";
import BookingFlowReveal from "./BookingFlowReveal";
import { BookingFlowCardSkeleton } from "./BookingFlowStepBar";

type SlotSessionFilter = "all" | "morning" | "afternoon" | "evening";

// Nhãn và icon cho segmented tabs buổi trong ngày
const SESSION_TABS: { value: SlotSessionFilter; label: string; icon: string }[] = [
  { value: "all",       label: "Cả ngày", icon: "☀️" },
  { value: "morning",   label: "Sáng",    icon: "🌅" },
  { value: "afternoon", label: "Chiều",   icon: "🌤️" },
  { value: "evening",   label: "Tối",     icon: "🌙" },
];

interface Step3SlotProps {
  loading: boolean;
  slots: AvailableSlotItem[];
  slotSessionFilter: SlotSessionFilter;
  setSlotSessionFilter: (v: SlotSessionFilter) => void;
  slotAvailableOnly: boolean;
  setSlotAvailableOnly: (v: (prev: boolean) => boolean) => void;
  onSelectSlot: (slot: AvailableSlotItem) => void;
  onBack: () => void;
}

export default function BookingFlowStep3Slot({
  loading,
  slots,
  slotSessionFilter,
  setSlotSessionFilter,
  slotAvailableOnly,
  setSlotAvailableOnly,
  onSelectSlot,
  onBack,
}: Step3SlotProps) {
  // Áp filter buổi + chỉ còn trống
  const filteredSlots = slots.filter((slot) => {
    const hour = parseInt(slot.startTime.slice(0, 2), 10);
    if (slotSessionFilter === "morning"   && hour >= 12)         return false;
    if (slotSessionFilter === "afternoon" && (hour < 12 || hour >= 17)) return false;
    if (slotSessionFilter === "evening"   && hour < 17)          return false;
    if (slotAvailableOnly && (slot.remainingSlots === 0 || isSlotStarted(slot.workDate, slot.startTime))) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Clock size={18} className="text-dental-500 shrink-0" />
        <h2 className="font-medium text-neutral-700">Chọn khung giờ</h2>
      </div>

      {/* Filter row: Segmented tabs + toggle "Chỉ còn trống" */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        {/* Segmented control — thay thế <select> dropdown */}
        <div className="flex p-1 bg-neutral-100 rounded-xl flex-1">
          {SESSION_TABS.map((tab) => {
            const active = slotSessionFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                aria-pressed={active}
                onClick={() => setSlotSessionFilter(tab.value)}
                className={[
                  "flex-1 min-h-11 flex items-center justify-center gap-1 py-1.5 text-xs font-medium rounded-lg transition-colors duration-200",
                  active
                    ? "bg-white text-dental-700 shadow-sm"
                    : "text-neutral-500 hover:text-neutral-700",
                ].join(" ")}
              >
                <span aria-hidden="true">{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Toggle "Chỉ còn trống" dạng switch */}
        <button
          type="button"
          role="switch"
          aria-checked={slotAvailableOnly}
          onClick={() => setSlotAvailableOnly((v) => !v)}
          className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-neutral-200 bg-white hover:border-dental-200 transition-colors shrink-0"
        >
          <span className="text-xs text-neutral-600 font-medium whitespace-nowrap">Chỉ còn trống</span>
          <div
            className={[
              "relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200",
              slotAvailableOnly ? "bg-dental-500" : "bg-neutral-200",
            ].join(" ")}
          >
            <span
              className={[
                "inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform duration-200",
                slotAvailableOnly ? "translate-x-[18px]" : "translate-x-[3px]",
              ].join(" ")}
            />
          </div>
        </button>
      </div>

      {/* Danh sách slot */}
      {loading ? (
        <BookingFlowCardSkeleton count={4} />
      ) : filteredSlots.length === 0 ? (
        <BookingFlowReveal>
          <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center">
            <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
              <Clock size={18} className="text-neutral-400" />
            </div>
            <p className="text-sm font-medium text-neutral-600">Không có khung giờ phù hợp</p>
            <p className="text-xs text-neutral-400 mt-1">Thử đổi buổi hoặc bỏ lọc "Chỉ còn trống"</p>
            <button
              className="btn btn-secondary text-xs mt-4"
              onClick={() => {
                setSlotSessionFilter("all");
                setSlotAvailableOnly(() => false);
              }}
            >
              Khôi phục bộ lọc
            </button>
          </div>
        </BookingFlowReveal>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredSlots.map((slot, i) => {
            const isPast = isSlotStarted(slot.workDate, slot.startTime);
            const isFull = slot.remainingSlots === 0;
            // Slot đã qua giờ hoặc hết chỗ đều không cho chọn
            const isDisabled = isPast || isFull;
            const isLow = slot.remainingSlots > 0 && slot.remainingSlots <= 3;
            return (
              <BookingFlowReveal key={slot.doctorScheduleId} delay={i * 50}>
                <button
                  type="button"
                  onClick={() => !isDisabled && onSelectSlot(slot)}
                  disabled={isDisabled}
                  className={[
                    "card w-full text-left transition-all group",
                    isDisabled
                      ? "opacity-50 cursor-not-allowed bg-neutral-50 border-neutral-200"
                      : "hover:border-dental-300 hover:bg-dental-50/50 hover:shadow-sm cursor-pointer",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={[
                          "w-8 h-8 rounded-lg flex items-center justify-center transition-colors",
                          isDisabled ? "bg-neutral-100" : "bg-dental-50 group-hover:bg-dental-100",
                        ].join(" ")}
                      >
                        <Clock
                          size={14}
                          className={isDisabled ? "text-neutral-400" : "text-dental-500"}
                        />
                      </div>
                      <span
                        className={[
                          "font-medium text-sm",
                          isDisabled ? "text-neutral-400" : "text-dental-700",
                        ].join(" ")}
                      >
                        {fmtTime(slot.startTime)}
                      </span>
                    </div>

                    {/* Badge trạng thái — pulse khi còn ít chỗ */}
                    {isPast ? (
                      <span className="badge badge-neutral">Đã qua giờ</span>
                    ) : isFull ? (
                      <span className="badge badge-neutral">Hết chỗ</span>
                    ) : isLow ? (
                      <span className="badge badge-warning motion-safe:animate-pulse">
                        Còn {slot.remainingSlots} chỗ
                      </span>
                    ) : (
                      <span className="badge badge-success">
                        Còn {slot.remainingSlots} chỗ
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 pt-2.5 border-t border-neutral-100 flex items-center justify-between">
                    <span className="text-xs text-neutral-500">
                      {slot.doctorName}
                      {slot.roomName ? ` · ${slot.roomName}` : ""}
                    </span>
                    <span className="text-xs text-neutral-400">
                      {new Date(slot.workDate + "T00:00:00").toLocaleDateString("vi-VN")}
                    </span>
                  </div>
                </button>
              </BookingFlowReveal>
            );
          })}
        </div>
      )}

      <button className="btn btn-secondary text-sm" onClick={onBack}>
        <ChevronLeft size={14} /> Quay lại
      </button>
    </div>
  );
}
