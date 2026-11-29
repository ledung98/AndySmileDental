// Hàm ngày dùng chung cho dải ngày, lịch tháng và tóm tắt của luồng đặt lịch.
// Mọi ngày là chuỗi "YYYY-MM-DD" theo giờ địa phương, không dùng toISOString (lệch 1 ngày ở UTC+7).
import { toLocalIso } from "../../../utils/formatUtils";

const DOW_SHORT = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const DOW_LONG = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

export const parseIso = (iso: string) => new Date(iso + "T00:00:00");

export const addDays = (iso: string, n: number) => {
  const d = parseIso(iso);
  d.setDate(d.getDate() + n);
  return toLocalIso(d);
};

export const addMonths = (iso: string, n: number) => {
  const d = parseIso(iso);
  d.setMonth(d.getMonth() + n);
  return toLocalIso(d);
};

export const todayLocalIso = () => toLocalIso(new Date());

// Số ngày từ a đến b (b - a)
export const diffDays = (a: string, b: string) =>
  Math.round((parseIso(b).getTime() - parseIso(a).getTime()) / 86400000);

export const dowShort = (iso: string) => DOW_SHORT[parseIso(iso).getDay()];

// "30/11"
export const fmtDayMonth = (iso: string) => {
  const d = parseIso(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
};

// "Thứ Hai 30/11/2026"
export const fmtLongDate = (iso: string) => {
  const d = parseIso(iso);
  return `${DOW_LONG[d.getDay()]} ${fmtDayMonth(iso)}/${d.getFullYear()}`;
};

// "Tháng 12/2026"
export const fmtMonthTitle = (iso: string) => {
  const d = parseIso(iso);
  return `Tháng ${d.getMonth() + 1}/${d.getFullYear()}`;
};

export const firstOfMonth = (iso: string) => iso.slice(0, 8) + "01";

// Lưới tháng bắt đầu từ Thứ Hai: trả 42 ô (6 tuần) gồm cả ngày tháng trước và tháng sau
export const monthGrid = (monthIso: string) => {
  const first = parseIso(firstOfMonth(monthIso));
  const offset = (first.getDay() + 6) % 7; // Thứ Hai = 0
  const start = addDays(toLocalIso(first), -offset);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
};

// "08:00 đến 08:25": giờ kết thúc theo thời lượng dịch vụ (thời gian khám thật, như canvas);
// không có thời lượng thì dùng giờ kết thúc của khung
export const fmtTimeRange = (start: string, end?: string | null, durationMinutes?: number) => {
  const s = start.slice(0, 5);
  if (!durationMinutes) return end ? `${s} đến ${end.slice(0, 5)}` : s;
  const [h, m] = s.split(":").map(Number);
  const total = h * 60 + m + durationMinutes;
  return `${s} đến ${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};
