// Hàm tiện ích và hằng số liên quan đến booking — dùng chung toàn app (admin, doctor, receptionist)
import type { BadgeVariant } from "../components/ui/StatusBadge";

// Định dạng ngày từ ISO string hoặc LocalDate string, chấp nhận null/undefined
export function formatDate(val: string | null | undefined): string {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d.getTime())) return val;
  return d.toLocaleDateString("vi-VN");
}

// Định dạng giờ từ LocalTime "HH:mm:ss" — cắt lấy 5 ký tự đầu
export function formatTime(val: string | null | undefined): string {
  if (!val) return "";
  return val.slice(0, 5);
}

// Slot đã tới giờ bắt đầu (theo giờ máy người dùng) thì coi như đã qua, giao diện tô xám và không cho chọn
export function isSlotStarted(workDate: string, startTime: string): boolean {
  const start = new Date(`${workDate}T${startTime}`);
  if (isNaN(start.getTime())) return false;
  return start.getTime() <= Date.now();
}

// Map bookingStatus → BadgeVariant theo bảng 8 trạng thái ở extended-rules mục 7.6
export function getBookingStatusVariant(status: number): BadgeVariant {
  switch (status) {
    case 0: // Chờ xác nhận
    case 7: // Chờ thanh toán
      return "warning";
    case 1: // Đã xác nhận: trung tính, chưa cần ai xử lý
      return "neutral";
    case 2: // Đã check-in
      return "info";
    case 3: // Đang khám: brand đặc để nổi nhất danh sách
      return "brand";
    case 4: // Hoàn thành
      return "success";
    case 5: // Đã huỷ: chữ phụ, gạch ngang
      return "muted";
    case 6: // Không đến
      return "danger";
    default:
      return "neutral";
  }
}

// Map bookingStatus → nhãn tiếng Việt — dùng khi BE không trả về bookingStatusLabel
export function getBookingStatusLabel(status: number): string {
  switch (status) {
    case 0: return "Chờ xác nhận";
    case 1: return "Đã xác nhận";
    case 2: return "Đã check-in";
    case 3: return "Đang khám";
    case 4: return "Hoàn thành";
    case 5: return "Đã huỷ";
    case 6: return "Không đến";
    case 7: return "Chờ thanh toán";
    default: return "Không rõ";
  }
}

// Map bookingStatus → class badge CSS — dùng khi cần gán className trực tiếp thay vì dùng StatusBadge component
export const BOOKING_STATUS_BADGE: Record<number, string> = {
  0: "badge badge-warning",  // Chờ xác nhận
  1: "badge badge-neutral",  // Đã xác nhận
  2: "badge badge-info",     // Đã check-in
  3: "badge badge-brand",    // Đang khám
  4: "badge badge-success",  // Hoàn thành
  5: "badge badge-muted",    // Đã huỷ
  6: "badge badge-danger",   // Không đến
  7: "badge badge-warning",  // Chờ thanh toán
};
