// Hằng số và hàm tiện ích dùng chung trong DoctorDashboardPage
// Tách riêng để tránh lặp code giữa các subcomponent

// Lấy ngày hôm nay dạng yyyy-MM-dd theo múi giờ máy người dùng
export const todayIso = (): string => new Date().toLocaleDateString("sv-SE");

// Định dạng thời gian HH:mm từ chuỗi LocalTime "HH:mm:ss"
export const fmtTime = (t: string): string => t?.slice(0, 5) ?? "—";

// Mapping bookingStatus → nhãn + class badge, đồng bộ toàn app
export const STATUS_MAP: Record<number, { label: string; cls: string }> = {
  0: { label: "Chờ xác nhận", cls: "badge badge-warning" },
  1: { label: "Đã xác nhận", cls: "badge badge-warning" },
  2: { label: "Đã check-in", cls: "badge" },
  3: { label: "Đang khám", cls: "badge badge-success" },
  4: { label: "Hoàn thành", cls: "badge badge-success" },
  5: { label: "Đã huỷ", cls: "badge badge-danger" },
  6: { label: "Không đến", cls: "badge badge-danger" },
  7: { label: "Chờ thanh toán", cls: "badge badge-warning" },
};

// Mapping bookingType → nhãn hiển thị
export const TYPE_LABEL: Record<number, string> = {
  0: "Tư vấn",
  1: "Điều trị lần đầu",
  2: "Tái khám",
};

export const POLLING_INTERVAL_MS = 30_000;
