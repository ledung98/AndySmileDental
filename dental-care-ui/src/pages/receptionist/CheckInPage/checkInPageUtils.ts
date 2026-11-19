// Lấy ngày hiện tại theo định dạng dùng cho bộ lọc lịch hẹn.
export const todayIso = (): string => new Date().toLocaleDateString("sv-SE");

// Hiển thị giờ hẹn ngắn gọn trong bảng thao tác.
export const fmtTime = (value: string): string => value?.slice(0, 5) ?? "–";
