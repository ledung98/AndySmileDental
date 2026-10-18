// Hàm tiện ích và hằng số dùng chung cho ProfilePage

// Map ordinal -> nhãn học vị
export const DEGREE_LABEL: Record<number, string> = {
  0: "Bác sĩ",
  1: "CKI",
  2: "CKII",
  3: "Thạc sĩ",
  4: "Tiến sĩ",
  5: "Giáo sư",
};

// Map booking_status -> nhãn + class badge
export const BOOKING_STATUS_LABEL: Record<number, { label: string; cls: string }> = {
  0: { label: "Chờ xác nhận",   cls: "badge badge-warning" },
  1: { label: "Đã xác nhận",    cls: "badge badge-success" },
  2: { label: "Đã check-in",    cls: "badge badge-success" },
  3: { label: "Đang khám",      cls: "badge badge-warning" },
  4: { label: "Hoàn thành",     cls: "badge badge-success" },
  5: { label: "Đã huỷ",         cls: "badge badge-danger"  },
  6: { label: "Không đến",      cls: "badge badge-danger"  },
  7: { label: "Chờ thanh toán", cls: "badge badge-warning" },
};

// Trả về mảng 5 ngày T2-T6 của tuần hiện tại dạng "yyyy-MM-dd"
export function getCurrentWeekDays(): string[] {
  const today = new Date();
  const day = today.getDay();
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((day === 0 ? 7 : day) - 1));
  return Array.from({ length: 5 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d.toISOString().split("T")[0];
  });
}

// Định dạng ngày "yyyy-MM-dd" sang "dd/MM/yyyy"
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

// Lấy chữ viết tắt 2 ký tự từ họ tên đầy đủ
export function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}
