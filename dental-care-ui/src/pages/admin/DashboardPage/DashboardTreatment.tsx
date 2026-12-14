// Khối điều trị dài hạn: số kế hoạch niềng răng, implant đang theo, buổi sắp tới, quá hạn tái khám và tiền còn phải thu
import type { AdminTreatmentSummary } from '../../../types/dashboard'
import { formatDayMonth, formatMillions } from './dashboardUtils'
import { EmptyWidget } from './DashboardSkeleton'

interface Props { data: AdminTreatmentSummary }

const PLAN_TYPE_LABEL: Record<number, string> = { 0: 'Niềng răng', 1: 'Implant', 2: 'Khác' }

export default function DashboardTreatment({ data }: Props) {
  const active = data.activeBraces + data.activeImplant + data.activeOther

  return (
    <article aria-labelledby="treatment-title" className="card flex flex-col gap-4 p-5 md:p-6">
      <div>
        <h2 id="treatment-title" className="text-base font-medium text-ink">Điều trị dài hạn</h2>
        <p className="mt-1 text-sm text-muted">{data.activeBraces} niềng răng, {data.activeImplant} implant đang theo dõi</p>
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl bg-surface-subtle p-3">
          <span className="adm-num block text-xl font-medium text-ink">{active}</span>
          <span className="text-xs text-muted">đang điều trị</span>
        </div>
        <div className="rounded-xl bg-surface-subtle p-3">
          <span className="adm-num block text-xl font-medium text-ink">{data.dueNext7Days}</span>
          <span className="text-xs text-muted">tái khám 7 ngày tới</span>
        </div>
        <div className={`rounded-xl p-3 ${data.overdue > 0 ? 'bg-danger-soft' : 'bg-surface-subtle'}`}>
          <span className={`adm-num block text-xl font-medium ${data.overdue > 0 ? 'text-danger' : 'text-ink'}`}>{data.overdue}</span>
          <span className={`text-xs ${data.overdue > 0 ? 'text-danger' : 'text-muted'}`}>quá hạn tái khám</span>
        </div>
      </div>
      <div className="flex items-baseline justify-between gap-3 rounded-xl bg-warning-soft px-3 py-2.5">
        <span className="text-sm text-warning">Còn phải thu theo kế hoạch điều trị</span>
        <span className="adm-num shrink-0 text-right text-sm font-medium text-warning">
          {formatMillions(data.outstandingAmount)} tr · {data.outstandingPlans} kế hoạch
        </span>
      </div>
      {data.sessions.length === 0 ? <EmptyWidget message="Chưa có buổi điều trị nào được lên lịch" /> : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {data.sessions.map(session => {
            const done = session.completedSessions ?? 0
            const total = session.totalSessions ?? 0
            const percent = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0
            return (
              <li key={session.treatmentPlanId} className="flex flex-col gap-1.5">
                <div className="flex justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="font-medium text-ink">{session.patientCode}</span>
                    <span className="text-muted"> · {session.planTitle || PLAN_TYPE_LABEL[session.planType ?? 2]}</span>
                  </span>
                  {total > 0 && <span className="adm-num shrink-0 text-muted">buổi {done}/{total}</span>}
                </div>
                {total > 0 && (
                  <div className="h-1.5 rounded-full bg-surface-subtle" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={`Tiến độ ${session.patientCode}`}>
                    <div className="h-1.5 rounded-full bg-[var(--ad-accent)]" style={{ width: `${percent}%` }} />
                  </div>
                )}
                <div className="flex justify-between gap-2 text-xs">
                  <span className={session.overdue ? 'font-medium text-danger' : 'text-muted'}>
                    {session.overdue ? `Quá hạn, dự kiến ${formatDayMonth(session.plannedDate)}` : `Tái khám dự kiến ${formatDayMonth(session.plannedDate)}`}
                  </span>
                  <span className="adm-num shrink-0 text-muted">đã thu {formatMillions(session.amountPaid)}/{formatMillions(session.totalAmount)} tr</span>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </article>
  )
}
