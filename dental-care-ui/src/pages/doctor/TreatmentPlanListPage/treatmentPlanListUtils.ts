// Hằng số và hàm tiện ích dùng chung trong TreatmentPlanListPage
// Mapping loại kế hoạch, trạng thái, badge và format tiền tệ / ngày tháng

// Nhãn cho loại kế hoạch điều trị
export const PLAN_TYPE_LABEL: Record<number, string> = {
  0: "Niềng răng (Braces)",
  1: "Cấy ghép Implant",
  2: "Khác",
};

// Nhãn trạng thái kế hoạch
export const PLAN_STATUS_LABEL: Record<number, string> = {
  0: "Đang điều trị",
  1: "Hoàn thành",
  2: "Đã huỷ",
  3: "Tạm dừng",
};

// Class badge tương ứng với trạng thái
export const PLAN_STATUS_BADGE: Record<number, string> = {
  0: "badge-warning",
  1: "badge-success",
  2: "badge-danger",
  3: "badge-neutral",
};

// Lựa chọn filter loại kế hoạch
export const TYPE_OPTIONS = [
  { value: "", label: "Tất cả loại" },
  { value: 0, label: "Niềng răng (Braces)" },
  { value: 1, label: "Cấy ghép Implant" },
  { value: 2, label: "Khác" },
];

// Lựa chọn filter trạng thái — mặc định ưu tiên xem đang điều trị
export const STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: 0, label: "Đang điều trị" },
  { value: 3, label: "Tạm dừng" },
  { value: 1, label: "Hoàn thành" },
  { value: 2, label: "Đã huỷ" },
];

// Format tiền VNĐ
export const formatCurrency = (value: number) =>
  value.toLocaleString("vi-VN", { style: "currency", currency: "VND" });

// Format ngày ISO sang dd/MM/yyyy
export const formatDate = (iso: string) => {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("vi-VN");
};
