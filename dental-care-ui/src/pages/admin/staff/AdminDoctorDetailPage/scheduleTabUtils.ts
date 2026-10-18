// Hàm tiện ích dùng chung trong DoctorScheduleTab và WeekPickerDropdown

export function toLocalDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatTime(t: string): string {
  return t.slice(0, 5);
}

export function calcDuration(start: string, end: string): string {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const mins = (eh * 60 + em) - (sh * 60 + sm);
  if (mins <= 0) return "?";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h${m}p`;
}

// Lấy thứ Hai đầu tuần chứa ngày d
export function getMondayOf(d: Date): Date {
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const mon = new Date(d);
  mon.setDate(d.getDate() + diff);
  return mon;
}

// Tạo mảng 7 ngày từ thứ Hai đến Chủ Nhật
export function getWeekDays(monday: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

// Lấy tất cả các thứ Hai trong tháng/năm cho trước
export function getWeeksOfMonth(year: number, month: number): Date[] {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const firstMonday = getMondayOf(firstDay);
  const weeks: Date[] = [];
  const cur = new Date(firstMonday);
  while (cur <= lastDay) {
    weeks.push(new Date(cur));
    cur.setDate(cur.getDate() + 7);
  }
  return weeks;
}

export const MONTH_NAMES = [
  "Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4",
  "Tháng 5", "Tháng 6", "Tháng 7", "Tháng 8",
  "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12",
];

export const DAY_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

// Nhãn trạng thái duyệt slot
export const CONFIRM_STATUS: Record<number, { label: string; cls: string }> = {
  0: { label: "Tự tạo", cls: "bg-neutral-100 text-neutral-500" },
  1: { label: "Chờ duyệt", cls: "badge-warning" },
  2: { label: "Đã duyệt", cls: "badge-success" },
  3: { label: "Từ chối", cls: "badge-danger" },
};

// Nhãn trạng thái slot
export const SCHEDULE_STATUS: Record<number, { label: string; cls: string }> = {
  0: { label: "Còn chỗ", cls: "badge-success" },
  1: { label: "Đầy", cls: "badge-warning" },
  2: { label: "Khoá", cls: "badge-danger" },
  3: { label: "Huỷ", cls: "bg-neutral-100 text-neutral-400" },
};
