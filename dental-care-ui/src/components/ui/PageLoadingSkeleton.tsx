// Component skeleton toàn trang — dùng khi fetch dữ liệu trang chi tiết (detail page)
// Thay thế PageSkeleton viết riêng trong AdminPatientDetailPage và tương tự
// Khác với SkeletonRow (dùng trong <tbody>), cái này render card độc lập ngoài table

interface PageLoadingSkeletonProps {
  // Số dòng skeleton trong card — mặc định 6
  rows?: number;
}

export default function PageLoadingSkeleton({ rows = 6 }: PageLoadingSkeletonProps) {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-6 bg-surface-subtle rounded w-48" />
      <div className="card p-6 space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-4 bg-surface-subtle rounded w-full" />
        ))}
      </div>
    </div>
  );
}
