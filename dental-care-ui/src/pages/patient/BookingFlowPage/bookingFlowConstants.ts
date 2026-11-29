import { formatDoctorName } from "../../../utils/formatUtils";
// Hằng số dùng chung cho toàn bộ luồng đặt lịch (BookingFlowPage)
// Tách ra để tránh lặp lại và đồng bộ với LandingPage.tsx

// Màu badge theo serviceType enum (0=SINGLE, 1=BRACES, 2=IMPLANT, 3=CONSULTATION)
export const SERVICE_TYPE_BADGE_CLASS: Record<number, string> = {
  0: "badge-success",
  1: "badge-warning",
  2: "badge-info",
  3: "badge-neutral",
};

// Nhãn hiển thị theo serviceType
export const SERVICE_TYPE_LABELS: Record<number, string> = {
  0: "Đơn lẻ",
  1: "Niềng răng",
  2: "Implant",
  3: "Tư vấn",
};

// Icon Phosphor theo serviceType
export const SERVICE_TYPE_ICON: Record<number, string> = {
  0: "ph-tooth",
  1: "ph-git-branch",
  2: "ph-anchor",
  3: "ph-chat-circle-text",
};

// Màu avatar bác sĩ luân phiên — đồng bộ với LandingPage.tsx
export const DOCTOR_AVATAR_BG = ["bg-dental-100", "bg-teal-100", "bg-amber-100"];
export const DOCTOR_AVATAR_TEXT = ["text-dental-700", "text-teal-700", "text-amber-700"];

// Nhãn học hàm học vị bác sĩ theo enum Degree (0=BS, 1=CKI, ...)
export const DEGREE_LABELS: Record<number, string> = {
  0: "BS",
  1: "CKI",
  2: "CKII",
  3: "ThS",
  4: "TS",
  5: "GS",
};

// Nhãn quan hệ trong hồ sơ bệnh nhân theo enum RelationshipType
export const RELATIONSHIP_LABELS: Record<number, string> = {
  0: "Bản thân",
  1: "Con",
  2: "Bố/Mẹ",
  3: "Vợ/Chồng",
  4: "Khác",
};

// Helper format giờ HH:mm từ chuỗi "HH:mm:ss"
export const fmtTime = (t?: string) => t?.slice(0, 5) ?? "—";

// Helper lấy ngày hôm nay dạng ISO "YYYY-MM-DD" (dùng locale sv-SE để đảm bảo định dạng đúng)
export const todayIso = () => new Date().toLocaleDateString("sv-SE");

// Tên bác sĩ kèm học vị; tên trong dữ liệu đã có học vị thì giữ nguyên để không lặp
export const doctorDisplayName = (doc: { fullName: string; degree: number | null }) =>
  doc.degree != null ? formatDoctorName(doc.fullName, DEGREE_LABELS[doc.degree] + ".") : doc.fullName;

// Giá dịch vụ hiển thị cho bệnh nhân
export const fmtPrice = (price: number) => (price > 0 ? price.toLocaleString("vi-VN") + " đ" : "Miễn phí");
