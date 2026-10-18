// Định dạng HH:mm từ "HH:mm:ss"
export const fmtTime = (t: string) => t?.slice(0, 5) ?? "--";

// Lấy ngày hôm nay dạng yyyy-MM-dd
export const todayIso = () => new Date().toLocaleDateString("sv-SE");

export const GENDER_LABELS: Record<number, string> = { 0: "Nam", 1: "Nữ", 2: "Khác" };

export const CONFIRM_STATUS_LABELS: Record<number, string> = {
  0: "Bác sĩ tự tạo",
  2: "Đã duyệt",
};
