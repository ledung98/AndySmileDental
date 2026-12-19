// Khối "Cần xử lý": hoá đơn chờ quá lâu, lịch làm việc chờ duyệt, tái khám quá hạn, lịch không đến hôm nay
import { Link } from 'react-router-dom'
import type { AdminActionItems, AdminPendingInvoices } from '../../../types/dashboard'
import { formatCurrency, relativeTime } from './dashboardUtils'
import useNow from '../../../hooks/useNow'

interface Props { items: AdminActionItems; invoices: AdminPendingInvoices; overdueHours: number }

type Severity = 'critical' | 'warning' | 'info'

interface ActionRow { key: string; title: string; sub: string; action: string; to: string; severity: Severity }

// Mức độ hiển thị bằng chấm màu kèm chữ ẩn cho trình đọc màn hình, không dựa vào màu đơn thuần
const SEVERITY: Record<Severity, { dot: string; label: string }> = {
  critical: { dot: 'bg-[var(--ad-noshow)]', label: 'Khẩn' },
  warning: { dot: 'bg-[var(--ad-cancel)]', label: 'Ưu tiên' },
  info: { dot: 'bg-neutral-400', label: 'Thông tin' },
}

export default function DashboardActionItems({ items, invoices, overdueHours }: Props) {
  const now = useNow()
  const overdueInvoices = invoices.invoices.filter(invoice => now - new Date(invoice.pendingSince).getTime() > overdueHours * 3_600_000)

  const rows: ActionRow[] = [
    ...overdueInvoices.slice(0, 2).map(invoice => ({
      key: invoice.invoiceId,
      title: `Hoá đơn tồn của ${invoice.patientName} · ${relativeTime(invoice.pendingSince, now).replace(' trước', '')}`,
      sub: `${formatCurrency(invoice.finalAmount)}${invoice.doctorName ? ` · ${invoice.doctorName}` : ''}`,
      action: 'Mở thu ngân',
      to: '/admin/cashier',
      severity: 'critical' as const,
    })),
  ]
  const moreOverdue = items.overduePendingInvoices - Math.min(2, overdueInvoices.length)
  if (moreOverdue > 0) rows.push({ key: 'more-invoices', title: `${moreOverdue} hoá đơn tồn khác, quá ${overdueHours} giờ`, sub: 'Trang thu ngân', action: 'Xem', to: '/admin/cashier', severity: 'critical' })
  if (items.overdueFollowUps > 0) rows.push({ key: 'follow-ups', title: `${items.overdueFollowUps} bệnh nhân tái khám quá hạn`, sub: 'Niềng răng, implant', action: 'Xem danh sách', to: '/admin/bookings', severity: 'warning' })
  if (items.pendingScheduleApprovals > 0) rows.push({ key: 'schedules', title: `${items.pendingScheduleApprovals} lịch làm việc, mục duyệt`, sub: 'Từ hôm nay', action: 'Duyệt lịch', to: '/admin/schedule-approvals', severity: 'warning' })
  if (items.noShowToday > 0) rows.push({ key: 'no-show', title: `${items.noShowToday} lịch vắng hôm nay`, sub: 'Nhóm bệnh nhân vắng mặt', action: 'Xem lịch', to: '/admin/bookings', severity: 'info' })

  return (
    <article aria-labelledby="actions-title" className="card flex flex-col gap-3 p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h2 id="actions-title" className="text-base font-medium text-ink">Việc tồn đọng</h2>
          <p className="mt-1 text-sm text-muted">Trang xử lý tương ứng của từng việc</p>
        </div>
        <span className="adm-num text-sm text-muted">{rows.length} mục</span>
      </div>
      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-xl bg-surface-subtle px-4 py-8 text-center">
          <p className="text-sm font-medium text-ink">Danh sách tồn đọng: trống</p>
          <p className="text-xs text-muted">Hoá đơn, lịch duyệt, tái khám: đúng hạn</p>
        </div>
      ) : (
        <ul className="m-0 grid list-none grid-cols-1 gap-2.5 p-0 lg:grid-cols-2">
          {rows.map(row => (
            <li key={row.key} className="flex items-center gap-3 rounded-xl bg-surface-subtle px-3.5 py-3">
              <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${SEVERITY[row.severity].dot}`} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-medium text-ink">
                  <span className="mr-2 text-xs font-medium text-muted">{SEVERITY[row.severity].label}</span>
                  {row.title}
                </span>
                <span className="truncate text-xs text-muted">{row.sub}</span>
              </span>
              <Link to={row.to} className="btn btn-secondary min-h-11 shrink-0 px-3 text-sm">{row.action}</Link>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}
