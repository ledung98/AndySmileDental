// Utility format dùng chung toàn app — tiền VND, ngày giờ, ngày hôm nay
// Thay thế các hàm định nghĩa lặp lại trong CashierPage, DentalServicePage, BookingManagementPage, v.v.

// Định dạng số tiền VND — ví dụ: 1500000 → "1.500.000 ₫"
export function formatCurrency(value: number): string {
  return value.toLocaleString("vi-VN", { style: "currency", currency: "VND" });
}

// Định dạng chuỗi ISO datetime → "HH:mm dd/MM/yyyy" — dùng cho createdAt, paidAt
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

// Định dạng chuỗi ISO date → "dd/MM/yyyy" — dùng cho workDate, dueDate
export function formatDate(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("vi-VN");
}

// Đổi Date sang "YYYY-MM-DD" theo giờ máy người dùng.
// Không dùng toISOString() vì hàm đó đổi về UTC, ở múi giờ +7 sẽ lùi 1 ngày.
export function toLocalIso(d: Date): string {
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

// Trả về ngày hôm nay dạng "YYYY-MM-DD" theo giờ máy người dùng — dùng làm default cho ô lọc ngày
export function todayStr(): string {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

// Trả về ngày hôm nay dạng "YYYY-MM-DD" dùng sv-SE locale — khớp với input[type=date]
export function todayIso(): string {
  return new Date().toLocaleDateString("sv-SE");
}

// Tên bác sĩ trong dữ liệu có thể đã kèm học vị (ví dụ "BS. Dương Thị Quỳnh").
// Chỉ gắn thêm danh xưng khi tên chưa có, tránh hiển thị lặp "BS. BS.".
const DOCTOR_TITLE_PATTERN = /^(BS|BSCKI{0,2}|CKI{1,2}|ThS|TS|PGS|GS)\.?\s|^Bác sĩ\s/i;

export function formatDoctorName(name: string | null | undefined, title = "BS."): string {
  if (!name) return "";
  const trimmed = name.trim();
  return DOCTOR_TITLE_PATTERN.test(trimmed) ? trimmed : `${title} ${trimmed}`;
}
