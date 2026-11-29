// Bản nháp đặt lịch trong sessionStorage: tự lưu ở mọi bước để tải lại trang hoặc rẽ sang tạo hồ sơ không mất lựa chọn.
// sessionStorage tự mất khi đóng tab. Bản nháp hết hạn sau 30 phút vì khung giờ có thể đã kín.
// Không lưu token hay dữ liệu hồ sơ; ghi chú (có thể chứa triệu chứng) chỉ lưu khi rẽ sang tạo hồ sơ.
// Bản nháp gắn với tài khoản đã lưu nó: đăng xuất hoặc đổi tài khoản trong cùng tab thì bản nháp cũ bị bỏ.

import type { DentalServiceItem, AvailableSlotItem } from "../../../api/bookingPublicApi";
import useAuthStore from "../../../store/authStore";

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
  // accountId lúc lưu; null khi khách chưa đăng nhập (đăng nhập xong vẫn dùng tiếp được)
  owner: string | null;
}

const currentAccountId = () => useAuthStore.getState().accountId;

export const saveBookingDraft = (draft: BookingDraft) => {
  const stored: StoredDraft = { ...draft, v: DRAFT_VERSION, savedAt: Date.now(), owner: currentAccountId() };
  sessionStorage.setItem(BOOKING_DRAFT_KEY, JSON.stringify(stored));
};

// Trả null nếu không có, sai phiên bản, đã quá 30 phút hoặc thuộc tài khoản khác
export const loadBookingDraft = (): BookingDraft | null => {
  const raw = sessionStorage.getItem(BOOKING_DRAFT_KEY);
  if (!raw) return null;
  try {
    const draft = JSON.parse(raw) as StoredDraft;
    if (draft.v !== DRAFT_VERSION || !draft.selectedService || Date.now() - draft.savedAt > DRAFT_TTL_MS
      || (draft.owner && draft.owner !== currentAccountId())) {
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
