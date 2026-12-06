import type { QueueEntrySummary } from "../../../types/queue";
import { formatDoctorName } from "../../../utils/formatUtils";

// Lấy ngày hiện tại theo định dạng dùng cho bộ lọc lịch hẹn.
export const todayIso = (): string => new Date().toLocaleDateString("sv-SE");

// Hiển thị giờ hẹn ngắn gọn trong bảng thao tác.
export const fmtTime = (value: string): string => value?.slice(0, 5) ?? "–";

// Số phút đã trễ so với giờ hẹn "HH:mm:ss" của ngày đang xem; chỉ tính khi xem hôm nay
export const minutesLateToday = (startTime: string, isToday: boolean) => {
  if (!isToday) return 0;
  const [hour, minute] = startTime.split(":").map(Number);
  const start = new Date();
  start.setHours(hour, minute, 0, 0);
  return Math.floor((Date.now() - start.getTime()) / 60_000);
};

// Dòng hiển thị cho ca đang khám, lấy từ danh sách calledPatients của hàng chờ
export const inProgressRows = (called: QueueEntrySummary[]) => called.map(entry => ({
  key: entry.queueEntryId,
  primary: entry.patientName,
  secondary: `${formatDoctorName(entry.doctorName)}${entry.roomName ? ` · ${entry.roomName}` : ""}${entry.calledAt ? ` · từ ${entry.calledAt.slice(11, 16)}` : ""}`,
  badge: "Đang khám",
  badgeClass: "badge badge-brand",
}));
