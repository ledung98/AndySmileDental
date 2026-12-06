export function DashboardSkeleton({ className = "h-36" }: { className?: string }) {
  return <div className={`card animate-pulse bg-surface-raised ${className}`}><div className="h-4 w-1/3 rounded bg-surface-subtle"/><div className="mt-5 h-8 w-2/3 rounded bg-surface-subtle"/><div className="mt-4 h-3 w-full rounded bg-surface-subtle"/></div>
}

export function DashboardError({ message }: { message: string }) {
  return <div className="card border-danger/25 bg-danger-soft p-5 text-sm text-danger"><i className="ph ph-warning-circle mr-2"/>{message}</div>
}
