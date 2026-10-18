// Component skeleton tbody dùng chung cho table danh sách — N dòng x M cột
// Thay thế TableSkeleton viết riêng trong DentalServicePage, RoomPage, DepartmentPage
// Khác với SkeletonRow (render 1 <tr> đơn lẻ), cái này render nhiều <tr> cho toàn bộ body
// LƯU Ý: component này chỉ render <tr>, KHÔNG bọc <tbody> —
// người dùng phải tự đặt bên trong <tbody> của table cha

interface TableSkeletonBodyProps {
  // Số dòng skeleton — mặc định 5
  rows?: number;
  // Số cột skeleton — mặc định 6
  cols?: number;
}

export default function TableSkeletonBody({ rows = 5, cols = 6 }: TableSkeletonBodyProps) {
  // Chỉ render <tr> thuần — KHÔNG bọc <tbody>, người dùng phải tự đặt bên trong <tbody> của table cha
  return Array.from({ length: rows }).map((_, i) => (
    <tr key={i} className="border-b border-neutral-100">
      {Array.from({ length: cols }).map((_, j) => (
        <td key={j} className="px-4 py-3">
          <div className="h-4 bg-neutral-100 rounded-xl animate-pulse" />
        </td>
      ))}
    </tr>
  ));
}
