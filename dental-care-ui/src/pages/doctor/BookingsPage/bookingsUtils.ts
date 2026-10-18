// Hàm tiện ích và hằng số dùng chung trong BookingsPage
// Tách riêng để tránh lặp giữa filter bar và bảng

// Định dạng thời gian HH:mm từ chuỗi LocalTime "HH:mm:ss"
export const fmtTime = (t: string): string => t?.slice(0, 5) ?? "—";

// Định dạng ngày sang dd/MM/yyyy
export const fmtDate = (iso: string): string => {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("vi-VN");
};

// Lấy ngày hôm nay dạng yyyy-MM-dd cho input[type=date]
export const todayIso = (): string => new Date().toLocaleDateString("sv-SE");

// Mapping bookingType → nhãn hiển thị
export const TYPE_MAP: Record<number, string> = {
  0: "Tư vấn",
  1: "Điều trị lần đầu",
  2: "Tái khám",
};

// Các lựa chọn filter trạng thái booking
export const STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: 1, label: "Đã xác nhận" },
  { value: 2, label: "Đã check-in" },
  { value: 3, label: "Đang khám" },
  { value: 7, label: "Chờ thanh toán" },
  { value: 4, label: "Hoàn thành" },
  { value: 5, label: "Đã huỷ" },
  { value: 6, label: "Không đến" },
];

export const POLLING_INTERVAL_MS = 30_000;

// Badge variant + label cho paymentStatus
export const getPaymentVariant = (status: number) =>
  status === 1 ? ("success" as const) : ("warning" as const);

export const getPaymentLabel = (status: number): string =>
  status === 1 ? "Đã thanh toán" : "Chưa thanh toán";
