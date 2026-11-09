export function DashboardSkeleton({ className = "h-36" }: { className?: string }) {
  return <div className={`card animate-pulse bg-surface-raised ${className}`}><div className="h-4 w-1/3 rounded bg-neutral-100"/><div className="mt-5 h-8 w-2/3 rounded bg-neutral-100"/><div className="mt-4 h-3 w-full rounded bg-neutral-100"/></div>
}

export function DashboardError({ message }: { message: string }) {
  return <div className="card border-red-200 bg-red-50 p-5 text-sm text-red-700"><i className="ph ph-warning-circle mr-2"/>{message}</div>
}
