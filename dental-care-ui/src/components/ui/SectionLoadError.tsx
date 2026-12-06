interface SectionLoadErrorProps {
  message: string;
  onRetry: () => void;
  loading?: boolean;
  hasStaleData?: boolean;
}

// Báo lỗi ngay tại khu dữ liệu và cho phép tải lại mà không ảnh hưởng khu khác.
export default function SectionLoadError({ message, onRetry, loading = false, hasStaleData = false }: SectionLoadErrorProps) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger">
      <span>{message}{hasStaleData ? " Đang hiển thị dữ liệu đã tải trước đó." : ""}</span>
      <button type="button" className="btn btn-secondary text-xs" disabled={loading} onClick={onRetry}>
        {loading ? "Đang tải..." : "Thử lại"}
      </button>
    </div>
  );
}
