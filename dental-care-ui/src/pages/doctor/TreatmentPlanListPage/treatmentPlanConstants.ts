// Hằng số dùng chung trong TreatmentPlanPage và các subcomponent

export const PLAN_TYPE_LABEL: Record<number, string> = {
  0: "Niềng răng (Braces)",
  1: "Cấy ghép Implant",
  2: "Khác",
};

export const PLAN_STATUS_LABEL: Record<number, string> = {
  0: "Đang điều trị",
  1: "Hoàn thành",
  2: "Đã huỷ",
  3: "Tạm dừng",
};

export const PLAN_STATUS_BADGE: Record<number, string> = {
  0: "badge-warning",
  1: "badge-success",
  2: "badge-danger",
  3: "badge-neutral",
};

export const SESSION_STATUS_LABEL: Record<number, string> = {
  0: "Chưa thực hiện",
  1: "Đã hoàn thành",
  2: "Đã bỏ qua",
};

export const SESSION_STATUS_BADGE: Record<number, string> = {
  0: "badge-warning",
  1: "badge-success",
  2: "badge-neutral",
};

export const PAYMENT_SCHEDULE_STATUS_LABEL: Record<number, string> = {
  0: "Chưa đến hạn",
  1: "Đã thu",
  2: "Quá hạn",
};

export const PAYMENT_SCHEDULE_STATUS_BADGE: Record<number, string> = {
  0: "badge-warning",
  1: "badge-success",
  2: "badge-danger",
};

export const formatCurrency = (value: number) =>
  value.toLocaleString("vi-VN", { style: "currency", currency: "VND" });
