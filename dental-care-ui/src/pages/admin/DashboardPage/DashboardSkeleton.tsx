export const WidgetSkeleton = ({ height = 'h-56' }: { height?: string }) => (
  <div className={`card ${height} animate-pulse`}>
    <div className="mb-5 h-4 w-40 rounded-xl bg-neutral-100 dark:bg-neutral-800" />
    <div className="h-[calc(100%-2.25rem)] rounded-xl bg-neutral-100 dark:bg-neutral-800" />
  </div>
)
export const ErrorWidget = ({ message, onRetry }: { message: string; onRetry: () => void }) => <div className="card flex min-h-32 flex-col items-center justify-center gap-3 border-red-200 text-center text-sm text-red-600 dark:border-red-900/40 dark:text-red-400"><p>{message}</p><button type="button" onClick={onRetry} className="btn btn-secondary">Thử lại</button></div>
export const EmptyWidget = ({ message }: { message: string }) => <div className="flex h-48 flex-col items-center justify-center gap-2 text-center"><span className="text-3xl text-neutral-300">◎</span><p className="text-sm text-neutral-500">{message}</p><p className="text-xs text-neutral-400">Dữ liệu mới sẽ hiển thị tại đây.</p></div>
