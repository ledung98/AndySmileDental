// Component dòng skeleton dùng chung cho table — thay thế RowSkeleton viết riêng ở từng trang
// Số cột cấu hình qua prop `cols` — mặc định 5 (khớp với CashierPage đang dùng)

interface SkeletonRowProps {
  // Số cột trong dòng skeleton — mặc định 5
  cols?: number;
}

export default function SkeletonRow({ cols = 5 }: SkeletonRowProps) {
  return (
    <tr className="animate-pulse">
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 bg-surface-subtle rounded w-full" />
        </td>
      ))}
    </tr>
  );
}
