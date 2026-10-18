// Tab lịch làm việc — Admin xem lịch bác sĩ theo tuần dạng time grid 30 phút
// Trục X: 7 ngày trong tuần. Trục Y: các khung giờ có slot. Click ô mở drawer chi tiết.
import { useState, useEffect, useCallback, useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getAdminDoctorSchedulesByRange, getAdminDoctorWeeklyStats } from "../../../../api/scheduleApi";
import type { DoctorScheduleResponse, DoctorWeeklyStats } from "../../../../api/scheduleApi";
import ScheduleSlotDrawer from "./ScheduleSlotDrawer";
import WeekPickerDropdown from "./WeekPickerDropdown";
import {
  toLocalDateStr,
  formatTime,
  getMondayOf,
  getWeekDays,
} from "./scheduleTabUtils";

interface Props {
  staffId: string;
}

const DAY_FULL_LABELS = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

// Format ngày thành dd/MM/yyyy
function formatDate(d: Date): string {
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

// Màu ô slot theo status + confirmStatus
function getSlotStyle(s: DoctorScheduleResponse): string {
  if (!s.active || s.status === 3) {
    return "bg-neutral-100 text-neutral-400 border-neutral-200 cursor-default";
  }
  if (s.status === 2) {
    return "bg-red-50 text-red-500 border-red-200 hover:bg-red-100 cursor-pointer";
  }
  if (s.status === 1) {
    return "bg-amber-50 text-amber-600 border-amber-200 hover:bg-amber-100 cursor-pointer";
  }
  if (s.confirmStatus === 3) {
    return "bg-red-50 text-red-400 border-red-200 hover:bg-red-100 cursor-pointer";
  }
  if (s.confirmStatus === 1) {
    return "bg-amber-50 text-amber-600 border-amber-200 hover:bg-amber-100 cursor-pointer";
  }
  return "bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100 cursor-pointer";
}

function getSlotDot(s: DoctorScheduleResponse): string {
  if (!s.active || s.status === 3) return "bg-neutral-300";
  if (s.status === 2) return "bg-red-400";
  if (s.status === 1) return "bg-amber-400";
  if (s.confirmStatus === 3) return "bg-red-400";
  if (s.confirmStatus === 1) return "bg-amber-400";
  return "bg-teal-500";
}

// Chuyển "HH:mm:ss" thành số phút tính từ 00:00
function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export default function DoctorScheduleTab({ staffId }: Props) {
  const [monday, setMonday] = useState<Date>(() => getMondayOf(new Date()));
  const [schedules, setSchedules] = useState<DoctorScheduleResponse[]>([]);
  const [stats, setStats] = useState<DoctorWeeklyStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [openSlotId, setOpenSlotId] = useState<string | null>(null);
  const [showWeekPicker, setShowWeekPicker] = useState(false);
  const [pickerMonth, setPickerMonth] = useState<{ year: number; month: number }>(() => ({
    year: monday.getFullYear(),
    month: monday.getMonth(),
  }));

  const weekDays = getWeekDays(monday);
  const fromDate = toLocalDateStr(weekDays[0]);
  const toDate = toLocalDateStr(weekDays[6]);
  const todayStr = toLocalDateStr(new Date());

  const fetchWeek = useCallback(async () => {
    if (!staffId) return;
    setLoading(true);
    try {
      const [schRes, statRes] = await Promise.allSettled([
        getAdminDoctorSchedulesByRange(staffId, fromDate, toDate),
        getAdminDoctorWeeklyStats(staffId, fromDate, toDate),
      ]);
      if (schRes.status === "fulfilled") setSchedules(schRes.value);
      if (statRes.status === "fulfilled") setStats(statRes.value);
    } finally {
      setLoading(false);
    }
  }, [staffId, fromDate, toDate]);

  useEffect(() => {
    fetchWeek();
  }, [fetchWeek]);

  const shiftWeek = (delta: number) => {
    const next = new Date(monday);
    next.setDate(monday.getDate() + delta * 7);
    setMonday(next);
  };

  // Tính danh sách khung giờ duy nhất (theo startTime) có trong tuần, sắp xếp tăng dần
  const timeRows = useMemo(() => {
    const times = new Set<string>();
    schedules.forEach((s) => times.add(s.startTime));
    return Array.from(times).sort((a, b) => toMinutes(a) - toMinutes(b));
  }, [schedules]);

  // Map nhanh: "dateStr__startTime" -> slot, tra cứu O(1) khi render grid
  const slotMap = useMemo(() => {
    const map = new Map<string, DoctorScheduleResponse>();
    schedules.forEach((s) => {
      map.set(`${s.workDate}__${s.startTime}`, s);
    });
    return map;
  }, [schedules]);

  const hasData = schedules.length > 0;

  // Width cố định cho cột ngày: 1/7 còn lại sau cột giờ 64px
  const COL_WIDTH = "w-[calc((100%-64px)/7)] min-w-[110px]";

  return (
    <div className="space-y-5">
      {/* Thanh điều hướng tuần */}
      <div className="flex items-center gap-2">
        <button className="btn btn-secondary p-1.5" onClick={() => shiftWeek(-1)}>
          <ChevronLeft size={16} />
        </button>

        {showWeekPicker ? (
          <WeekPickerDropdown
            monday={monday}
            fromDate={fromDate}
            toDate={toDate}
            pickerMonth={pickerMonth}
            onPickerMonthChange={setPickerMonth}
            onWeekSelect={setMonday}
            onClose={() => setShowWeekPicker(false)}
          />
        ) : (
          <button
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:border-teal-300 hover:bg-teal-50/40 transition-colors text-sm text-neutral-600"
            onClick={() => {
              setPickerMonth({ year: monday.getFullYear(), month: monday.getMonth() });
              setShowWeekPicker(true);
            }}
          >
            <span className="font-medium">{fromDate} – {toDate}</span>
          </button>
        )}

        <button className="btn btn-secondary p-1.5" onClick={() => shiftWeek(1)}>
          <ChevronRight size={16} />
        </button>

        <button
          className="btn btn-secondary text-xs ml-auto"
          onClick={() => setMonday(getMondayOf(new Date()))}
        >
          Tuần này
        </button>
      </div>

      {/* Stats nhanh theo tuần */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: "Tổng giờ", value: `${stats.totalWorkHours}h` },
            { label: "Số ngày", value: stats.workDays },
            { label: "Số ca", value: stats.totalSchedules },
            { label: "Booking", value: stats.totalBookings },
            { label: "Hoàn thành", value: stats.bookingDone },
          ].map((item) => (
            <div key={item.label} className="card p-3 text-center">
              <p className="text-lg font-medium text-neutral-800">{item.value}</p>
              <p className="text-xs text-neutral-400 mt-0.5">{item.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Skeleton */}
      {loading && (
        <div className="space-y-2 animate-pulse">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-neutral-100 rounded-xl" />
          ))}
        </div>
      )}

      {/* Time grid — trục Y là khung giờ, trục X là 7 ngày */}
      {!loading && hasData && (
        <div className="overflow-x-auto rounded-2xl border border-neutral-200">
          <table className="border-collapse" style={{ width: "100%", tableLayout: "fixed" }}>
            <colgroup>
              {/* Cột giờ cố định 64px */}
              <col style={{ width: "64px" }} />
              {/* 7 cột ngày chia đều phần còn lại */}
              {weekDays.map((_, i) => (
                <col key={i} style={{ width: `calc((100% - 64px) / 7)` }} />
              ))}
            </colgroup>
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200">
                <th className="px-2 py-2.5 text-xs text-neutral-400 font-medium text-left border-r border-neutral-200">
                  Giờ
                </th>
                {weekDays.map((day, idx) => {
                  const dateStr = toLocalDateStr(day);
                  const isToday = dateStr === todayStr;
                  const dayOfWeek = day.getDay(); // 0=CN, 1=T2...
                  const isLast = idx === 6;
                  return (
                    <th
                      key={dateStr}
                      className={`px-2 py-2.5 text-center border-r border-neutral-300 ${isLast ? "border-r-0" : ""} ${isToday ? "bg-dental-100" : ""}`}
                    >
                      <p className={`text-xs font-medium ${isToday ? "text-dental-700" : "text-neutral-500"}`}>
                        {DAY_FULL_LABELS[dayOfWeek]}
                      </p>
                      <p className={`text-xs mt-0.5 ${isToday ? "text-dental-700 font-medium" : "text-neutral-600"}`}>
                        {formatDate(day)}
                      </p>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {timeRows.map((timeKey) => (
                <tr key={timeKey} className="border-b border-neutral-300 last:border-0">
                  {/* Ô giờ cố định, không co giãn */}
                  <td className="px-2 py-2 text-xs text-neutral-400 font-medium border-r border-neutral-200 whitespace-nowrap">
                    {formatTime(timeKey)}
                  </td>
                  {weekDays.map((day) => {
                    const dateStr = toLocalDateStr(day);
                    const slot = slotMap.get(`${dateStr}__${timeKey}`);
                    const isToday = dateStr === todayStr;

                    return (
                      <td
                        key={dateStr}
                        className={`px-1.5 py-1.5 align-middle border-r border-neutral-300 last:border-r-0 ${isToday ? "bg-dental-50" : ""}`}
                      >
                        {slot ? (
                          <button
                            onClick={() => {
                              if (slot.status !== 3 && slot.active) {
                                setOpenSlotId(slot.doctorScheduleId);
                              }
                            }}
                            className={`w-full h-16 rounded-xl border px-2 py-1.5 text-left transition-colors ${getSlotStyle(slot)}`}
                          >
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${getSlotDot(slot)}`} />
                              <span className="text-xs font-medium leading-none truncate">
                                {formatTime(slot.startTime)}–{formatTime(slot.endTime)}
                              </span>
                            </div>
                            <p className="text-[11px] leading-none opacity-70">
                              {slot.currentSlots}/{slot.maxSlots} BN
                            </p>
                            {slot.roomName && (
                              <p className="text-[11px] leading-none opacity-60 truncate mt-0.5">
                                {slot.roomName}
                              </p>
                            )}
                          </button>
                        ) : (
                          // Ô trống giữ đúng chiều cao để grid không lệch
                          <div className="h-16 rounded-xl border border-dashed border-neutral-100" />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Chú thích màu */}
      {!loading && hasData && (
        <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-500">
          {[
            { dot: "bg-teal-500", label: "Còn chỗ" },
            { dot: "bg-amber-400", label: "Đầy / Chờ duyệt" },
            { dot: "bg-red-400", label: "Khoá / Từ chối" },
            { dot: "bg-neutral-300", label: "Đã huỷ" },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${item.dot}`} />
              {item.label}
            </div>
          ))}
        </div>
      )}

      {!loading && !hasData && (
        <p className="text-center text-neutral-400 text-sm py-10">
          Bác sĩ không có ca làm việc nào trong tuần này
        </p>
      )}

      <ScheduleSlotDrawer
        scheduleId={openSlotId}
        onClose={() => setOpenSlotId(null)}
      />
    </div>
  );
}
