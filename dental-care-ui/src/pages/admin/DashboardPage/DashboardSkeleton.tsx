export const WidgetSkeleton = ({ height = 'h-56' }: { height?: string }) => (
  <div className={`card ${height} animate-pulse`}>
    <div className="mb-5 h-4 w-40 rounded-xl bg-surface-subtle" />
    <div className="h-[calc(100%-2.25rem)] rounded-xl bg-surface-subtle" />
  </div>
)
export const ErrorWidget = ({ message, onRetry }: { message: string; onRetry: () => void }) => <div className="card flex min-h-32 flex-col items-center justify-center gap-3 border-danger/25 text-center text-sm text-danger"><p>{message}</p><button type="button" onClick={onRetry} className="btn btn-secondary">Thử lại</button></div>
export const EmptyWidget = ({ message }: { message: string }) => <div className="flex h-48 flex-col items-center justify-center gap-2 text-center"><span className="text-3xl text-placeholder">◎</span><p className="text-sm text-muted">{message}</p><p className="text-xs text-muted">Dữ liệu mới sẽ hiển thị tại đây.</p></div>
