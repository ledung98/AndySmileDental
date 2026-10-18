// Hằng số dùng chung trong các component của BookingDetailPage
// Tách ra file riêng để tránh định nghĩa lặp giữa MedicalRecordSection, PatientHistoryModal, v.v.

export const SERVICE_TYPE_LABEL: Record<number, string> = {
  0: "Khám đơn lẻ",
  1: "Niềng răng (Braces)",
  2: "Cấy ghép Implant",
  3: "Tư vấn",
};

export const BOOKING_STATUS_LABEL: Record<number, string> = {
  0: "Chờ xác nhận",
  1: "Đã xác nhận",
  2: "Đã check-in",
  3: "Đang khám",
  4: "Hoàn thành",
  5: "Đã hủy",
  6: "Không đến",
  7: "Chờ thanh toán",
};

export const BOOKING_STATUS_BADGE: Record<number, string> = {
  0: "badge-warning",
  1: "badge-warning",
  2: "badge-warning",
  3: "badge-warning",
  4: "badge-success",
  5: "badge-danger",
  6: "badge-danger",
  7: "badge-warning",
};

export const IMPLANT_STAGE_LABEL: Record<number, string> = {
  0: "Nhổ răng",
  1: "Đặt Implant",
  2: "Lành thương",
  3: "Phục hình mão răng",
};
