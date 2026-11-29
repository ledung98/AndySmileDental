// Bản nháp đặt lịch trong sessionStorage: tự lưu ở mọi bước để tải lại trang hoặc rẽ sang tạo hồ sơ không mất lựa chọn.
// sessionStorage tự mất khi đóng tab. Bản nháp hết hạn sau 30 phút vì khung giờ có thể đã kín.
// Không lưu token hay dữ liệu hồ sơ; ghi chú (có thể chứa triệu chứng) chỉ lưu khi rẽ sang tạo hồ sơ.

import type { DentalServiceItem, AvailableSlotItem } from "../../../api/bookingPublicApi";

const DRAFT_VERSION = 2;
const DRAFT_TTL_MS = 30 * 60 * 1000;
const BOOKING_DRAFT_KEY = "andy-booking-draft";

export interface BookingDraft {
  step: number;
  selectedService: DentalServiceItem;
  doctorId: string | null;
  doctorName: string | null;
  workDate: string;
  selectedSlot: AvailableSlotItem | null;
  note?: string;
}

interface StoredDraft extends BookingDraft {
  v: number;
  savedAt: number;
}

export const saveBookingDraft = (draft: BookingDraft) => {
  const stored: StoredDraft = { ...draft, v: DRAFT_VERSION, savedAt: Date.now() };
  sessionStorage.setItem(BOOKING_DRAFT_KEY, JSON.stringify(stored));
};

// Trả null nếu không có, sai phiên bản hoặc đã quá 30 phút
export const loadBookingDraft = (): BookingDraft | null => {
  const raw = sessionStorage.getItem(BOOKING_DRAFT_KEY);
  if (!raw) return null;
  try {
    const draft = JSON.parse(raw) as StoredDraft;
    if (draft.v !== DRAFT_VERSION || !draft.selectedService || Date.now() - draft.savedAt > DRAFT_TTL_MS) {
      sessionStorage.removeItem(BOOKING_DRAFT_KEY);
      return null;
    }
    return draft;
  } catch {
    sessionStorage.removeItem(BOOKING_DRAFT_KEY);
    return null;
  }
};

export const clearBookingDraft = () => {
  sessionStorage.removeItem(BOOKING_DRAFT_KEY);
};
