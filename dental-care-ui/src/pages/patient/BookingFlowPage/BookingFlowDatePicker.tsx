import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Zap } from "lucide-react";
import { getPublicAvailability } from "../../../api/bookingPublicApi";
import type { AvailabilityDay } from "../../../api/bookingPublicApi";
import {
  addDays,
  addMonths,
  dowShort,
  firstOfMonth,
  fmtDayMonth,
  fmtLongDate,
  fmtMonthTitle,
  monthGrid,
  todayLocalIso,
} from "./bookingFlowDates";
import { runAfterEffect } from "../../../hooks/useAutoLoad";

// Mỗi lần hỏi Backend lấy 62 ngày (bằng giới hạn app.booking.availability.max-days)
const FETCH_DAYS = 62;

interface DatePickerProps {
  serviceId: number;
  // null: mọi bác sĩ của dịch vụ
  doctorStaffId: string | null;
  value: string;
  onChange: (date: string) => void;
  // Lần tải đầu, nếu ngày đang chọn không còn khung thì tự chọn ngày sớm nhất có lịch
  autoSelectEarliest?: boolean;
}

interface DayInfo {
  label: string;
  // Nhãn ngắn cho ô hẹp ở điện thoại
  short: string;
  disabled: boolean;
  low: boolean;
}

// Bộ chọn ngày theo canvas: nút "Lịch sớm nhất", dải 7 ngày có số khung trống, lịch tháng và nút nhảy nhanh
// cho bệnh nhân được dặn quay lại sau vài tuần hoặc vài tháng (niềng răng, implant)
export default function BookingFlowDatePicker({
  serviceId,
  doctorStaffId,
  value,
  onChange,
  autoSelectEarliest = false,
}: DatePickerProps) {
  const today = todayLocalIso();
  const [dayMap, setDayMap] = useState<Map<string, AvailabilityDay>>(new Map());
  const [loadedUntil, setLoadedUntil] = useState<string | null>(null);
  const [lastOpenDate, setLastOpenDate] = useState<string | null>(null);
  const [earliest, setEarliest] = useState<{ date: string; time: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [mode, setMode] = useState<"week" | "month">("week");
  const [weekStart, setWeekStart] = useState(value && value >= today ? value : today);
  const [monthAnchor, setMonthAnchor] = useState(firstOfMonth(value || today));
  const requestRef = useRef(0);
  const autoSelectedRef = useRef(false);
  const valueRef = useRef(value);
  useEffect(() => { valueRef.current = value; }, [value]);

  // Tải thêm 62 ngày bắt đầu từ fromDate rồi gộp vào bản đồ ngày
  const loadRange = useCallback(
    async (fromDate: string, reset: boolean) => {
      const reqId = ++requestRef.current;
      setLoading(true);
      setError(false);
      try {
        const res = await getPublicAvailability(
          serviceId, fromDate, addDays(fromDate, FETCH_DAYS - 1), doctorStaffId ?? undefined);
        if (reqId !== requestRef.current) return;
        const data = res.data.data;
        setDayMap((prev) => {
          const next = reset ? new Map<string, AvailabilityDay>() : new Map(prev);
          data.days.forEach((d) => next.set(d.workDate, d));
          return next;
        });
        setLoadedUntil(data.toDate);
        setLastOpenDate(data.lastOpenDate);
        if (reset) {
          const first = data.earliestDate && data.earliestTime
            ? { date: data.earliestDate, time: data.earliestTime } : null;
          setEarliest(first);
          // Ngày đang chọn không có khung trống thì nhảy sang ngày sớm nhất có lịch
          const current = valueRef.current;
          const currentHasSlot = data.days.some((d) => d.workDate === current);
          if (autoSelectEarliest && !autoSelectedRef.current && first && !currentHasSlot) {
            autoSelectedRef.current = true;
            setWeekStart(first.date);
            setMonthAnchor(firstOfMonth(first.date));
            onChange(first.date);
          }
        }
      } catch {
        if (reqId === requestRef.current) setError(true);
      } finally {
        if (reqId === requestRef.current) setLoading(false);
      }
    },
    // onChange do cha truyền, không đưa vào deps để tránh tải lại liên tục
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [serviceId, doctorStaffId, autoSelectEarliest],
  );

  // Đổi dịch vụ hoặc bác sĩ thì tải lại từ hôm nay
  useEffect(() => runAfterEffect(() => {
    autoSelectedRef.current = false;
    setLoadedUntil(null);
    void loadRange(today, true);
  }), [loadRange, today]);

  // Giữ ngày đang chọn nằm trong dải 7 ngày đang hiển thị; chỉ xét khi value đổi, làm ngay lúc render
  const [trackedValue, setTrackedValue] = useState(value);
  if (trackedValue !== value) {
    setTrackedValue(value);
    if (value && (value < weekStart || value > addDays(weekStart, 6))) {
      setWeekStart(value < today ? today : value);
    }
  }

  // Xem tới ngày chưa tải thì tải tiếp từ ngày ngay sau phần đã có
  const visibleEnd = mode === "week" ? addDays(weekStart, 6) : monthGrid(monthAnchor)[41];
  useEffect(() => {
    if (loading || !loadedUntil || visibleEnd <= loadedUntil) return;
    return runAfterEffect(() => { void loadRange(addDays(loadedUntil, 1), false); });
  }, [visibleEnd, loadedUntil, loading, loadRange]);

  const dayInfo = (iso: string): DayInfo => {
    if (iso < today) return { label: "Đã qua", short: "", disabled: true, low: false };
    // Không tải được tóm tắt: vẫn cho chọn ngày như trước, danh sách bác sĩ hoặc khung giờ sẽ cho biết còn chỗ không
    if (error && !dayMap.has(iso)) return { label: "Xem", short: "Xem", disabled: false, low: false };
    const day = dayMap.get(iso);
    if (day) return { label: `${day.slotCount} khung`, short: String(day.slotCount), disabled: false, low: day.slotCount <= 2 };
    if (!loadedUntil || iso > loadedUntil) return { label: "...", short: "...", disabled: true, low: false };
    if (!lastOpenDate || iso > lastOpenDate) return { label: "Chưa mở", short: "Chưa mở", disabled: true, low: false };
    return { label: "Không có lịch", short: "Hết", disabled: true, low: false };
  };

  // Giới hạn lật: không quá 31 ngày sau ngày xa nhất đã mở lịch
  const horizon = addDays(lastOpenDate && lastOpenDate > today ? lastOpenDate : addDays(today, FETCH_DAYS), 31);

  const select = (iso: string) => {
    onChange(iso);
    setMonthAnchor(firstOfMonth(iso));
    if (iso < weekStart || iso > addDays(weekStart, 6)) setWeekStart(iso);
  };

  // Nhảy nhanh: chọn ngày đầu tiên còn khung từ mốc trở đi trong phần đã tải; chưa có thì chỉ dời dải ngày tới mốc
  const pendingJumpRef = useRef<string | null>(null);
  const jumpTo = (target: string) => {
    const found = [...dayMap.keys()].filter((d) => d >= target).sort()[0];
    if (found) {
      select(found);
      return;
    }
    // Chưa tải tới mốc: dời dải ngày tới mốc, tải xong thì tự chọn ngày đầu tiên còn khung
    pendingJumpRef.current = target;
    setWeekStart(target);
    setMonthAnchor(firstOfMonth(target));
  };

  useEffect(() => {
    const target = pendingJumpRef.current;
    if (!target || !loadedUntil || loadedUntil < addDays(target, 6)) return;
    pendingJumpRef.current = null;
    const found = [...dayMap.keys()].filter((d) => d >= target).sort()[0];
    if (found) select(found);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayMap, loadedUntil]);

  const quickJumps = [
    { label: "Sau 2 tuần", target: addDays(today, 14) },
    { label: "Sau 1 tháng", target: addMonths(today, 1) },
    { label: "Sau 2 tháng", target: addMonths(today, 2) },
  ];

  const dayButtonClass = (iso: string, info: DayInfo, compact: boolean) => {
    const selected = iso === value;
    return [
      "rounded-xl border flex flex-col items-center transition-colors",
      compact ? "py-1.5 px-0.5 min-h-14" : "py-2.5 px-1 min-h-[4.5rem]",
      selected
        ? "border-dental-500 bg-dental-50 text-dental-800 dark:bg-dental-500/15 dark:text-dental-100"
        : info.disabled
          ? "border-neutral-100 bg-neutral-50 text-neutral-400 cursor-not-allowed"
          : "border-neutral-200 bg-white text-neutral-800 hover:border-dental-300 hover:bg-dental-50/50 dark:hover:bg-dental-500/10",
    ].join(" ");
  };

  const metaClass = (iso: string, info: DayInfo) =>
    iso === value
      ? "text-dental-700 dark:text-dental-200"
      : info.low
        ? "text-amber-700 dark:text-amber-300"
        : "text-neutral-500";

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const canPrevWeek = weekStart > today;
  const canNextWeek = addDays(weekStart, 7) <= horizon;
  const canPrevMonth = monthAnchor > firstOfMonth(today);
  const canNextMonth = addMonths(monthAnchor, 1) <= horizon;

  return (
    <div className="space-y-3">
      {/* Lịch sớm nhất */}
      <div className="flex flex-wrap items-center gap-2">
        {earliest ? (
          <button
            type="button"
            className="btn btn-secondary text-xs min-h-9"
            onClick={() => select(earliest.date)}
          >
            <Zap size={13} className="text-dental-500" aria-hidden="true" />
            Lịch sớm nhất: {fmtLongDate(earliest.date).replace(/\/\d{4}$/, "")}, {earliest.time.slice(0, 5)}
          </button>
        ) : (
          !loading && !error && (
            <p className="text-xs text-neutral-500">Chưa có khung trống trong {FETCH_DAYS} ngày tới.</p>
          )
        )}
        <button
          type="button"
          className="btn btn-secondary text-xs min-h-9"
          aria-pressed={mode === "month"}
          onClick={() => setMode(mode === "week" ? "month" : "week")}
        >
          <CalendarDays size={13} aria-hidden="true" />
          {mode === "week" ? "Xem lịch tháng" : "Xem theo tuần"}
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-xs text-neutral-600">
          Không tải được lịch còn trống.
          <button type="button" className="text-dental-700 underline" onClick={() => loadRange(today, true)}>
            Tải lại
          </button>
        </div>
      )}

      {mode === "week" ? (
        <div className="flex items-stretch gap-1.5">
          <button
            type="button"
            aria-label="Tuần trước"
            disabled={!canPrevWeek}
            onClick={() => setWeekStart(addDays(weekStart, -7) < today ? today : addDays(weekStart, -7))}
            className="shrink-0 w-8 rounded-xl border border-neutral-200 flex items-center justify-center text-neutral-500 hover:border-dental-300 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronLeft size={16} />
          </button>
          <div role="group" aria-label="Chọn ngày khám" className="grid grid-cols-7 gap-1.5 flex-1 min-w-0">
            {weekDays.map((iso) => {
              const info = dayInfo(iso);
              return (
                <button
                  key={iso}
                  type="button"
                  aria-pressed={iso === value}
                  aria-label={`${fmtLongDate(iso)}, ${info.label}`}
                  disabled={info.disabled}
                  onClick={() => select(iso)}
                  className={dayButtonClass(iso, info, false)}
                >
                  <span className="text-[11px] font-medium">{iso === today ? "Hôm nay" : dowShort(iso)}</span>
                  <span className="text-lg font-semibold leading-tight tabular-nums">{iso.slice(8, 10)}</span>
                  <span className={`text-[10px] sm:text-[11px] leading-tight tabular-nums ${metaClass(iso, info)}`}>
                    <span className="sm:hidden">{info.short}</span>
                    <span className="hidden sm:inline">{info.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            aria-label="Tuần sau"
            disabled={!canNextWeek}
            onClick={() => setWeekStart(addDays(weekStart, 7))}
            className="shrink-0 w-8 rounded-xl border border-neutral-200 flex items-center justify-center text-neutral-500 hover:border-dental-300 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-neutral-200 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label="Tháng trước"
              disabled={!canPrevMonth}
              onClick={() => setMonthAnchor(addMonths(monthAnchor, -1))}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-neutral-500 hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={16} />
            </button>
            <p className="text-sm font-medium text-neutral-800" aria-live="polite">{fmtMonthTitle(monthAnchor)}</p>
            <button
              type="button"
              aria-label="Tháng sau"
              disabled={!canNextMonth}
              onClick={() => setMonthAnchor(addMonths(monthAnchor, 1))}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-neutral-500 hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-neutral-500" aria-hidden="true">
            {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => <span key={d}>{d}</span>)}
          </div>
          <div role="group" aria-label={`Chọn ngày khám trong ${fmtMonthTitle(monthAnchor)}`} className="grid grid-cols-7 gap-1">
            {monthGrid(monthAnchor).map((iso) => {
              const inMonth = iso.slice(0, 7) === monthAnchor.slice(0, 7);
              if (!inMonth) return <span key={iso} aria-hidden="true" />;
              const info = dayInfo(iso);
              return (
                <button
                  key={iso}
                  type="button"
                  aria-pressed={iso === value}
                  aria-label={`${fmtLongDate(iso)}, ${info.label}`}
                  disabled={info.disabled}
                  onClick={() => select(iso)}
                  className={dayButtonClass(iso, info, true)}
                >
                  <span className="text-sm font-semibold tabular-nums">{Number(iso.slice(8, 10))}</span>
                  <span className={`text-[9px] sm:text-[10px] leading-tight ${metaClass(iso, info)}`}>
                    <span className="sm:hidden">{info.short}</span>
                    <span className="hidden sm:inline">{info.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Nhảy nhanh cho lịch hẹn xa */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-neutral-500">Đi nhanh tới:</span>
        {quickJumps.map((q) => (
          <button
            key={q.label}
            type="button"
            onClick={() => jumpTo(q.target)}
            className="text-xs rounded-full border border-neutral-200 px-3 min-h-8 text-neutral-600 hover:border-dental-300 hover:text-dental-700"
          >
            {q.label} <span className="text-neutral-400">({fmtDayMonth(q.target)})</span>
          </button>
        ))}
      </div>
    </div>
  );
}
