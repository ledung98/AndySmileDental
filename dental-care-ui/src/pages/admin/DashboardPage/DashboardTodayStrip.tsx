// Dải "Nhịp hôm nay": bốn số đo tải trong ngày (lịch hẹn, phòng đang dùng, thời gian chờ khám, hoá đơn chờ thu).
// Việc đang kẹt nằm ở khối "Cần xử lý" cuối trang nên dải này không lặp lại ca không đến hay lịch huỷ thành ô riêng
import { Link } from 'react-router-dom'
import type { AdminOperationsToday, AdminPendingSummary } from '../../../types/dashboard'
import { formatMillions } from './dashboardUtils'

interface Props { operations: AdminOperationsToday; pending: AdminPendingSummary }

export default function DashboardTodayStrip({ operations, pending }: Props) {
  const freeRooms = Math.max(0, operations.activeRooms - operations.roomsInUse.length)
  const arrivedPercent = operations.totalAppointments > 0 ? Math.round((operations.arrived / operations.totalAppointments) * 100) : null
  const hasOverdue = pending.overdueCount > 0

  // Chi tiết ca vắng và huỷ chỉ hiện khi có, để dòng phụ ngắn gọn ngày yên
  const appointmentNotes = [`${operations.arrived} đã đến phòng khám`]
  if (operations.noShow > 0) appointmentNotes.push(`${operations.noShow} không đến`)
  if (operations.cancelled > 0) appointmentNotes.push(`${operations.cancelled} huỷ`)

  return (
    <section aria-labelledby="ops-today-title" className="card p-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="ops-today-title" className="text-base font-medium text-ink">Nhịp hôm nay</h2>
        <Link to="/admin/queue" className="text-sm font-medium text-[var(--ad-accent)] hover:underline">Mở hàng đợi tiếp nhận</Link>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex flex-col gap-1.5 rounded-xl bg-surface-subtle px-4 py-3.5">
          <span className="flex items-center justify-between gap-2 text-sm font-medium text-muted">
            Lịch hẹn hôm nay
            {arrivedPercent !== null && <span className="badge badge-neutral adm-num">{arrivedPercent}% đã đến</span>}
          </span>
          <span className="adm-num text-2xl font-medium leading-tight text-ink">{operations.totalAppointments}</span>
          <span className="text-sm text-muted">{appointmentNotes.join(' · ')}</span>
        </div>

        <div className="flex flex-col gap-1.5 rounded-xl bg-surface-subtle px-4 py-3.5">
          <span className="text-sm font-medium text-muted">Phòng đang dùng</span>
          <span className="adm-num text-2xl font-medium leading-tight text-ink">{operations.roomsInUse.length}/{operations.activeRooms}</span>
          <span className="text-sm text-muted">{operations.inProgress} ca đang khám · {freeRooms} phòng trống</span>
          {operations.roomsInUse.length > 0 && (
            <span className="truncate text-xs text-muted" title={operations.roomsInUse.join(', ')}>{operations.roomsInUse.join(', ')}</span>
          )}
        </div>

        <div className="flex flex-col gap-1.5 rounded-xl bg-surface-subtle px-4 py-3.5">
          <span className="flex items-center justify-between gap-2 text-sm font-medium text-muted">
            Chờ khám trung bình
            <span className={`badge adm-num ${operations.longWaitCount > 0 ? 'badge-warning' : 'badge-success'}`}>
              {operations.longWaitCount > 0 ? `${operations.longWaitCount} ca quá ${operations.longWaitThresholdMinutes} phút` : `Dưới ${operations.longWaitThresholdMinutes} phút`}
            </span>
          </span>
          <span className="adm-num text-2xl font-medium leading-tight text-ink">
            {operations.avgWaitMinutes === null ? 'Chưa có' : <>{operations.avgWaitMinutes.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}<span className="ml-1 text-base text-muted">phút</span></>}
          </span>
          <span className="text-sm text-muted">
            {operations.avgExamMinutes === null ? 'Chưa có ca khám xong hôm nay' : `Khám trung bình ${operations.avgExamMinutes.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} phút`}
          </span>
        </div>

        <div className={`flex flex-col gap-1.5 rounded-xl px-4 py-3.5 ${hasOverdue ? 'bg-danger-soft' : 'bg-surface-subtle'}`}>
          <span className="flex items-center justify-between gap-2 text-sm font-medium text-muted">
            Hoá đơn chờ thu
            <span className={`badge adm-num ${hasOverdue ? 'badge-danger' : 'badge-success'}`}>
              {hasOverdue ? `${pending.overdueCount} quá ${pending.overdueThresholdHours} giờ` : 'Đúng hạn'}
            </span>
          </span>
          <span className="adm-num text-2xl font-medium leading-tight text-ink">{pending.pendingCount}</span>
          <span className="text-sm text-muted">Tổng {formatMillions(pending.pendingAmount)} tr đồng</span>
        </div>
      </div>
    </section>
  )
}
