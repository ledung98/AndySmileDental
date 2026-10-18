// Lưu/đọc/xóa tiến trình đặt lịch tạm thời vào sessionStorage
// Dùng khi bệnh nhân chưa có hồ sơ, phải rẽ sang /patient/profiles để tạo hồ sơ rồi quay lại /booking
// sessionStorage đảm bảo draft tự mất khi đóng tab, không bị nhầm giữa các phiên

import type {
  DentalServiceItem,
  AvailableSlotItem,
} from "../../../api/bookingPublicApi";

export interface BookingDraft {
  selectedService: DentalServiceItem;
  selectedSlot: AvailableSlotItem;
  note: string;
}

const BOOKING_DRAFT_KEY = "andy-booking-draft";

// Lưu draft hiện tại trước khi rẽ sang trang tạo hồ sơ
export const saveBookingDraft = (draft: BookingDraft) => {
  sessionStorage.setItem(BOOKING_DRAFT_KEY, JSON.stringify(draft));
};

// Đọc draft — trả về null nếu không có hoặc dữ liệu bị lỗi JSON
export const loadBookingDraft = (): BookingDraft | null => {
  const raw = sessionStorage.getItem(BOOKING_DRAFT_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as BookingDraft;
  } catch {
    return null;
  }
};

// Xóa draft sau khi đã khôi phục thành công để tránh tái sử dụng nhầm
export const clearBookingDraft = () => {
  sessionStorage.removeItem(BOOKING_DRAFT_KEY);
};
