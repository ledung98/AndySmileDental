// Hang so dung chung cho SchedulePage: slot template, nhan buoi, mau sac

export interface SlotTemplate {
  startTime: string;
  endTime: string;
  session: "morning" | "afternoon" | "evening";
}

// Tao danh sach 18 slot 30 phut chia 3 buoi: sang 08-11, chieu 13-17, toi 18-20
export const buildSlotTemplates = (): SlotTemplate[] => {
  const sessions: { from: string; to: string; key: SlotTemplate["session"] }[] = [
    { from: "08:00", to: "11:00", key: "morning" },
    { from: "13:00", to: "17:00", key: "afternoon" },
    { from: "18:00", to: "20:00", key: "evening" },
  ];
  const result: SlotTemplate[] = [];
  for (const { from, to, key } of sessions) {
    let cur = from;
    while (cur < to) {
      const [h, m] = cur.split(":").map(Number);
      const nextMin = m + 30 >= 60 ? m + 30 - 60 : m + 30;
      const nextHour = m + 30 >= 60 ? h + 1 : h;
      const next = `${String(nextHour).padStart(2, "0")}:${String(nextMin).padStart(2, "0")}`;
      if (next > to) break;
      result.push({ startTime: cur, endTime: next, session: key });
      cur = next;
    }
  }
  return result;
};

export const SLOT_TEMPLATES = buildSlotTemplates();

export const SESSION_LABEL: Record<SlotTemplate["session"], string> = {
  morning: "Ca sáng (08:00–11:00)",
  afternoon: "Ca chiều (13:00–17:00)",
  evening: "Ca tối (18:00–20:00)",
};

export const SESSION_LABEL_SHORT: Record<SlotTemplate["session"], string> = {
  morning: "Buổi sáng",
  afternoon: "Buổi chiều",
  evening: "Buổi tối",
};

export const SESSION_COLOR: Record<SlotTemplate["session"], string> = {
  morning: "bg-amber-400",
  afternoon: "bg-teal-400",
  evening: "bg-dental-700",
};

export const SESSION_CHIP_SELECTED: Record<SlotTemplate["session"], string> = {
  morning: "border-amber-400 bg-amber-50 text-amber-700",
  afternoon: "border-teal-500 bg-teal-50 text-teal-700",
  evening: "border-dental-500 bg-dental-50 text-dental-700",
};

// Tra nhan trang thai phe duyet cua slot
export const confirmStatusLabel = (s: number): string =>
  ({ 0: "Tự tạo", 1: "Chờ duyệt", 2: "Đã duyệt", 3: "Bị từ chối" })[s] ?? "Không rõ";

export const confirmStatusClass = (s: number): string =>
  ({
    0: "badge bg-neutral-100 text-neutral-600",
    1: "badge bg-amber-100 text-amber-700",
    2: "badge bg-teal-100 text-teal-700",
    3: "badge bg-red-100 text-red-700",
  })[s] ?? "badge bg-neutral-100 text-neutral-500";

// Tra nhan trang thai slot (con cho, day, khoa, huy)
export const slotStatusLabel = (s: number): string =>
  ({ 0: "Còn chỗ", 1: "Đã đầy", 2: "Đã khoá", 3: "Đã huỷ" })[s] ?? "Không rõ";

export const slotStatusClass = (s: number): string =>
  ({
    0: "badge bg-teal-100 text-teal-700",
    1: "badge bg-red-100 text-red-700",
    2: "badge bg-neutral-200 text-neutral-600",
    3: "badge bg-neutral-100 text-neutral-400",
  })[s] ?? "badge bg-neutral-100 text-neutral-500";

// Helpers thoi gian
export const toISODate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
};

export const isToday = (dateStr: string): boolean => dateStr === toISODate(new Date());

// Tao mang ngay trong thang (null = o trong truoc ngay dau thang)
export const buildCalendarDays = (year: number, month: number): (Date | null)[] => {
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);
  const startPad = (firstDay.getDay() + 6) % 7;
  const days: (Date | null)[] = [];
  for (let i = 0; i < startPad; i++) days.push(null);
  for (let d = 1; d <= lastDay.getDate(); d++) days.push(new Date(year, month - 1, d));
  return days;
};

// Lay khoang tuan (T2-CN) chua ngay d
export const getWeekRange = (d: Date): { start: Date; end: Date } => {
  const dow = (d.getDay() + 6) % 7;
  const start = new Date(d);
  start.setDate(d.getDate() - dow);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { start, end };
};

export const fmtDateShort = (d: Date): string =>
  `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;

// Xac dinh buoi cua slot theo startTime
export const getSessionOfSlot = (startTime: string): SlotTemplate["session"] | null => {
  const t = startTime.slice(0, 5);
  if (t >= "08:00" && t < "11:00") return "morning";
  if (t >= "13:00" && t < "17:00") return "afternoon";
  if (t >= "18:00" && t < "20:00") return "evening";
  return null;
};
