// Tiện ích dùng chung cho trang báo cáo: format, export CSV, nhãn loại dịch vụ
import type { AdminReportResponse } from "../../../../api/reportApi";

// Format số tiền sang VNĐ
export const formatVND = (value: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(value);

// Tính tỉ lệ phần trăm an toàn, tránh chia cho 0
export const safePct = (value: number, total: number) =>
  total === 0 ? 0 : Math.round((value / total) * 100);

// Bọc giá trị trong dấu ngoặc kép cho an toàn CSV
const csvCell = (value: string | number) =>
  `"${String(value).replace(/"/g, '""')}"`;

export const serviceTypeLabel: Record<string, string> = {
  SINGLE: "Đơn lẻ",
  BRACES: "Niềng răng",
  IMPLANT: "Implant",
  CONSULTATION: "Tư vấn",
};

// Xuất toàn bộ báo cáo đang xem ra file CSV (có BOM để Excel đọc đúng tiếng Việt)
export function exportReportToCsv(
  data: AdminReportResponse,
  month: number,
  year: number,
) {
  const rows: string[] = [];

  rows.push(csvCell(`Bao cao thang ${month}/${year}`));
  rows.push("");

  rows.push(csvCell("TONG QUAN"));
  rows.push([csvCell("Chi tieu"), csvCell("Gia tri")].join(","));
  rows.push([csvCell("Tong luot dat"), csvCell(data.totalBookings)].join(","));
  rows.push([csvCell("Hoan thanh"), csvCell(data.totalDone)].join(","));
  rows.push([csvCell("Da huy"), csvCell(data.totalCancelled)].join(","));
  rows.push([csvCell("Khong den"), csvCell(data.totalNoShow)].join(","));
  rows.push([csvCell("Doanh thu da thu (VND)"), csvCell(data.revenueFromPaid)].join(","));
  rows.push([csvCell("Chua thu (VND)"), csvCell(data.outstandingUnpaid)].join(","));
  rows.push([csvCell("Benh nhan moi"), csvCell(data.newPatients)].join(","));
  rows.push("");

  rows.push(csvCell("THEO KHOA"));
  rows.push(["Khoa", "Dat lich", "Hoan thanh", "Doanh thu (VND)", "Danh gia trung binh"].map(csvCell).join(","));
  data.byDepartment.forEach((d) => {
    rows.push([
      csvCell(d.departmentName),
      csvCell(d.totalBookings),
      csvCell(d.totalDone),
      csvCell(d.revenueFromPaid),
      csvCell(d.averageRating > 0 ? d.averageRating.toFixed(1) : ""),
    ].join(","));
  });
  rows.push("");

  rows.push(csvCell("THEO BAC SI"));
  rows.push(["Bac si", "Dat lich", "Hoan thanh", "Khong den", "Danh gia trung binh"].map(csvCell).join(","));
  data.byDoctor.forEach((d) => {
    rows.push([
      csvCell(d.fullName),
      csvCell(d.totalBookings),
      csvCell(d.totalDone),
      csvCell(d.totalNoShow),
      csvCell(d.averageRating > 0 ? d.averageRating.toFixed(1) : ""),
    ].join(","));
  });
  rows.push("");

  rows.push(csvCell("THEO LOAI DICH VU"));
  rows.push(["Loai dich vu", "So luong", "Ty le (%)"].map(csvCell).join(","));
  data.byServiceType.forEach((st) => {
    rows.push([
      csvCell(serviceTypeLabel[st.serviceType] ?? st.serviceType),
      csvCell(st.count),
      csvCell(st.percentage.toFixed(1)),
    ].join(","));
  });
  rows.push("");

  rows.push(csvCell("TOP 5 DICH VU DUOC DAT NHIEU NHAT"));
  rows.push(["Dich vu", "Khoa", "So lan dat"].map(csvCell).join(","));
  data.top5ServicesByBooking.forEach((s) => {
    rows.push([csvCell(s.serviceName), csvCell(s.departmentName), csvCell(s.count)].join(","));
  });
  rows.push("");

  rows.push(csvCell("TOP 5 DICH VU HOAN THANH NHIEU NHAT"));
  rows.push(["Dich vu", "Khoa", "So lan hoan thanh"].map(csvCell).join(","));
  data.top5ServicesByDone.forEach((s) => {
    rows.push([csvCell(s.serviceName), csvCell(s.departmentName), csvCell(s.count)].join(","));
  });

  const csvContent = "\uFEFF" + rows.join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `bao-cao-thang-${month}-${year}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
