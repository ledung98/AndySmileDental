// Hằng số và kiểu dữ liệu dùng chung trong PatientProfilesPage

export const GENDER_LABELS: Record<number, string> = { 0: "Nam", 1: "Nữ", 2: "Khác" };

export const RELATIONSHIP_LABELS: Record<number, string> = {
  0: "Bản thân",
  1: "Con",
  2: "Bố/Mẹ",
  3: "Vợ/Chồng",
  4: "Khác",
};

export const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export const PLAN_TYPE_LABEL: Record<number, string> = {
  0: "Niềng răng",
  1: "Implant",
  2: "Khác",
};

export const PLAN_STATUS_LABEL: Record<number, { label: string; cls: string }> = {
  0: { label: "Đang theo", cls: "badge badge-success" },
  1: { label: "Hoàn thành", cls: "badge badge-warning" },
  2: { label: "Đã huỷ", cls: "badge badge-danger" },
  3: { label: "Tạm dừng", cls: "badge badge-warning" },
};

export const BOOKING_STATUS_LABEL: Record<number, { label: string; cls: string }> = {
  0: { label: "Chờ xác nhận", cls: "badge badge-warning" },
  1: { label: "Đã xác nhận", cls: "badge badge-success" },
  2: { label: "Đã đến phòng khám", cls: "badge badge-info" },
  3: { label: "Đang được xử lý", cls: "badge badge-info" },
  4: { label: "Hoàn thành", cls: "badge badge-success" },
  5: { label: "Đã huỷ", cls: "badge badge-danger" },
  6: { label: "Không đến", cls: "badge badge-danger" },
  7: { label: "Chờ thanh toán", cls: "badge badge-warning" },
};

export interface ProfileForm {
  fullName: string;
  dateOfBirth: string;
  gender: number;
  phoneNumber: string;
  email: string;
  identityNumber: string;
  bloodType: string;
  allergyNote: string;
  medicalHistory: string;
  relationshipType: number;
  streetAddress: string;
}

// Giá trị khởi tạo cho form hồ sơ rỗng
export const emptyForm = (): ProfileForm => ({
  fullName: "",
  dateOfBirth: "",
  gender: 2,
  phoneNumber: "",
  email: "",
  identityNumber: "",
  bloodType: "",
  allergyNote: "",
  medicalHistory: "",
  relationshipType: 4,
  streetAddress: "",
});

// Chuyển ISO "YYYY-MM-DD" sang "DD/MM/YYYY" để hiển thị thân thiện
export function formatDate(iso: string) {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

// Lấy 2 chữ cái đầu của họ tên để hiển thị avatar chữ
export function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

// Key sessionStorage lưu draft đặt lịch — dùng để hiện banner quay lại đặt lịch
export const BOOKING_DRAFT_KEY = "andy-booking-draft";

// Số điện thoại phòng khám hiển thị trong hướng dẫn liên hệ lễ tân — đồng bộ với SettingsPage
// TODO: thay bằng API public clinic info khi BE có endpoint phù hợp
export const CLINIC_PHONE = "028 1234 5678";
