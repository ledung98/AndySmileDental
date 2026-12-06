// Hằng số và hàm tiện ích dùng chung trong DoctorDashboardPage
// Tách riêng để tránh lặp code giữa các subcomponent

// Lấy ngày hôm nay dạng yyyy-MM-dd theo múi giờ máy người dùng
export const todayIso = (): string => new Date().toLocaleDateString("sv-SE");

// Định dạng thời gian HH:mm từ chuỗi LocalTime "HH:mm:ss"
export const fmtTime = (t: string): string => t?.slice(0, 5) ?? "—";

export const formatCurrency = (value: number) => new Intl.NumberFormat("vi-VN", {
  style: "currency", currency: "VND", maximumFractionDigits: 0,
}).format(value);

export const percentChange = (current: number, previous: number): string => {
  const percentage = previous === 0
    ? (current > 0 ? 100 : 0)
    : Math.round(((current - previous) / previous) * 100);
  return percentage > 0 ? `+${percentage}` : `${percentage}`;
};

// Mapping bookingStatus → nhãn + class badge, đồng bộ toàn app
export const STATUS_MAP: Record<number, { label: string; cls: string }> = {
  0: { label: "Chờ xác nhận", cls: "badge badge-warning" },
  1: { label: "Đã xác nhận", cls: "badge badge-neutral" },
  2: { label: "Đã check-in", cls: "badge badge-info" },
  3: { label: "Đang khám", cls: "badge badge-brand" },
  4: { label: "Hoàn thành", cls: "badge badge-success" },
  5: { label: "Đã huỷ", cls: "badge badge-muted" },
  6: { label: "Không đến", cls: "badge badge-danger" },
  7: { label: "Chờ thanh toán", cls: "badge badge-warning" },
};

// Mapping bookingType → nhãn hiển thị
export const TYPE_LABEL: Record<number, string> = {
  0: "Tư vấn",
  1: "Điều trị lần đầu",
  2: "Tái khám",
};

export const PLAN_TYPE_LABEL: Record<number, string> = { 0: "Niềng răng", 1: "Implant", 2: "Khác" };

export const chartTooltipStyle = {
  borderRadius: 12,
  border: "1px solid var(--color-neutral-200)",
  backgroundColor: "var(--color-surface-raised)",
  color: "var(--color-neutral-800)",
  fontSize: 12,
};

export const POLLING_INTERVAL_MS = 30_000;
