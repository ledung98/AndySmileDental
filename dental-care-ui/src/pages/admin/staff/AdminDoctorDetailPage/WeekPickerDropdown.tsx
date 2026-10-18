// Dropdown chọn tuần — hiển thị danh sách các tuần trong tháng, cho phép điều hướng tháng
import { useRef, useEffect } from "react";
import { ChevronLeft, ChevronRight, Calendar, CalendarDays } from "lucide-react";
import {
  toLocalDateStr,
  getWeeksOfMonth,
  MONTH_NAMES,
} from "./scheduleTabUtils";

interface WeekPickerDropdownProps {
  monday: Date;
  fromDate: string;
  toDate: string;
  pickerMonth: { year: number; month: number };
  onPickerMonthChange: (m: { year: number; month: number }) => void;
  onWeekSelect: (monday: Date) => void;
  onClose: () => void;
}

export default function WeekPickerDropdown({
  monday,
  fromDate,
  toDate,
  pickerMonth,
  onPickerMonthChange,
  onWeekSelect,
  onClose,
}: WeekPickerDropdownProps) {
  const pickerRef = useRef<HTMLDivElement>(null);

  // Đóng khi click ra ngoài
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  const shiftMonth = (delta: number) => {
    const d = new Date(pickerMonth.year, pickerMonth.month + delta, 1);
    onPickerMonthChange({ year: d.getFullYear(), month: d.getMonth() });
  };

  return (
    <div className="relative" ref={pickerRef}>
      {/* Nút mở/đóng picker */}
      <button
        className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:border-teal-300 hover:bg-teal-50/40 transition-colors text-sm text-neutral-600"
        onClick={onClose}
      >
        <Calendar size={14} className="text-teal-600 shrink-0" />
        <span className="font-medium">{fromDate} – {toDate}</span>
        <CalendarDays size={14} className="text-neutral-400 shrink-0" />
      </button>

      {/* Dropdown */}
      <div className="absolute top-full left-0 mt-1.5 z-50 bg-white border border-neutral-200 rounded-2xl shadow-lg p-4 w-72">
        {/* Điều hướng tháng */}
        <div className="flex items-center justify-between mb-3">
          <button
            className="p-1 rounded-lg hover:bg-neutral-100 transition-colors"
            onClick={() => shiftMonth(-1)}
          >
            <ChevronLeft size={15} className="text-neutral-500" />
          </button>
          <span className="text-sm font-medium text-neutral-700">
            {MONTH_NAMES[pickerMonth.month]} {pickerMonth.year}
          </span>
          <button
            className="p-1 rounded-lg hover:bg-neutral-100 transition-colors"
            onClick={() => shiftMonth(1)}
          >
            <ChevronRight size={15} className="text-neutral-500" />
          </button>
        </div>

        {/* Danh sách tuần trong tháng */}
        <div className="space-y-1">
          {getWeeksOfMonth(pickerMonth.year, pickerMonth.month).map((mon) => {
            const sun = new Date(mon);
            sun.setDate(mon.getDate() + 6);
            const monStr = toLocalDateStr(mon);
            const sunStr = toLocalDateStr(sun);
            const isSelected = toLocalDateStr(monday) === monStr;
            return (
              <button
                key={monStr}
                onClick={() => {
                  onWeekSelect(mon);
                  onClose();
                }}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors ${
                  isSelected
                    ? "bg-teal-50 border border-teal-200 text-teal-700 font-medium"
                    : "hover:bg-neutral-50 text-neutral-600 border border-transparent"
                }`}
              >
                {monStr} – {sunStr}
              </button>
            );
          })}
        </div>

        {/* Về tháng hiện tại */}
        <button
          className="mt-3 w-full text-xs text-center text-teal-600 hover:underline"
          onClick={() => {
            const now = new Date();
            onPickerMonthChange({ year: now.getFullYear(), month: now.getMonth() });
          }}
        >
          Về tháng hiện tại
        </button>
      </div>
    </div>
  );
}
