// Hằng số và helper dùng chung cho BookingManagementPage
import type { BadgeVariant } from "../../../../components/ui/StatusBadge";

export const BOOKING_STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "0", label: "Chờ xác nhận" },
  { value: "1", label: "Đã xác nhận" },
  { value: "2", label: "Đã vào phòng chờ" },
  { value: "3", label: "Đang khám" },
  { value: "4", label: "Hoàn thành" },
  { value: "5", label: "Đã huỷ" },
  { value: "6", label: "Không đến" },
  { value: "7", label: "Chờ thu tiền" },
];

// Đồng bộ với PAGE_SIZE_OPTIONS nội bộ của Pagination component
export const PAGE_SIZE_OPTIONS = [10, 20, 50];

// Map bookingStatus → BadgeVariant để truyền vào StatusBadge shared
export function getStatusVariant(status: number): BadgeVariant {
  switch (status) {
    case 0: // Chờ xác nhận — PENDING
      return "warning";
    case 1: // Đã xác nhận — CONFIRMED
    case 2: // Đã check-in — CHECKED_IN
    case 3: // Đang khám — IN_PROGRESS
      return "info";
    case 4: // Hoàn thành — DONE
      return "success";
    case 5: // Đã huỷ — CANCELLED
    case 6: // Không đến — NO_SHOW
      return "danger";
    case 7: // Chờ thu tiền — WAITING_PAYMENT
      return "warning";
    default:
      return "neutral";
  }
}

// Map paymentStatus → BadgeVariant để truyền vào StatusBadge shared
export function getPaymentVariant(status: number): BadgeVariant {
  return status === 1 ? "success" : "warning";
}

// Kiểm tra booking có thể huỷ không (trừ DONE=4, NO_SHOW=6, WAITING_PAYMENT=7)
export function canCancel(status: number): boolean {
  return status !== 4 && status !== 6 && status !== 7;
}

// Format ngày dd/mm/yyyy, cắt phần time nếu có trước khi parse tránh Invalid Date
export function formatDate(dateStr: string): string {
  if (!dateStr) return "—";
  const datePart = dateStr.includes("T") ? dateStr.split("T")[0] : dateStr;
  const [year, month, day] = datePart.split("-");
  if (!year || !month || !day) return "—";
  return `${day}/${month}/${year}`;
}

// Format ngày giờ đầy đủ theo locale Việt Nam
export function formatDateTime(dateStr: string | null): string {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

// Cắt "08:00:00" còn "08:00"
export function formatTime(timeStr: string): string {
  if (!timeStr) return "—";
  return timeStr.slice(0, 5);
}

// Rút gọn mã lịch hẹn thành dạng DDMMYYYY-SEQUENCE, dễ đọc hơn mã gốc AND-YYYYMMDD-SEQUENCE.
export function formatCompactBookingCode(code: string): string {
  const parts = code.split("-");
  if (parts.length < 3) return code;
  const datePart = parts[1];
  const sequence = parts.slice(2).join("-");
  if (datePart.length !== 8) return code;
  const dd = datePart.slice(6, 8);
  const mm = datePart.slice(4, 6);
  const yyyy = datePart.slice(0, 4);
  return `${dd}${mm}${yyyy}-${sequence}`;
}
