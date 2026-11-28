// Dải "Vận hành hôm nay": lịch hẹn trong ngày, ca đang khám, chờ thanh toán, phòng đang dùng, không đến
import { Link } from 'react-router-dom'
import type { AdminOperationsToday, AdminPendingSummary } from '../../../types/dashboard'
import { formatMillions } from './dashboardUtils'

interface Props { operations: AdminOperationsToday; pending: AdminPendingSummary }

export default function DashboardTodayStrip({ operations, pending }: Props) {
  const freeRooms = Math.max(0, operations.activeRooms - operations.roomsInUse.length)
  const tiles = [
    { label: 'Lịch hẹn hôm nay', value: String(operations.totalAppointments), sub: `${operations.arrived} đã đến phòng khám` },
    { label: 'Đang khám', value: String(operations.inProgress), sub: operations.roomsInUse.length > 0 ? operations.roomsInUse.join(', ') : 'Chưa có ca nào' },
    { label: 'Chờ thanh toán', value: String(operations.waitingPayment), sub: `${pending.pendingCount} hoá đơn chờ, ${formatMillions(pending.pendingAmount)} tr` },
    { label: 'Phòng đang dùng', value: `${operations.roomsInUse.length}/${operations.activeRooms}`, sub: `${freeRooms} phòng trống` },
    { label: 'Không đến', value: String(operations.noShow), sub: operations.cancelled > 0 ? `${operations.cancelled} lịch đã huỷ` : 'Không có lịch huỷ' },
  ]

  return (
    <section aria-labelledby="ops-today-title" className="card p-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="ops-today-title" className="text-base font-medium text-neutral-900">Vận hành hôm nay</h2>
        <Link to="/admin/queue" className="text-sm font-medium text-[var(--ad-accent)] hover:underline">Mở hàng đợi tiếp nhận</Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(160px,1fr))]">
        {tiles.map(tile => (
          <div key={tile.label} className="flex flex-col gap-1.5 rounded-xl bg-neutral-50 px-4 py-3.5">
            <span className="text-[13px] font-medium text-neutral-500">{tile.label}</span>
            <span className="adm-num text-2xl font-medium leading-tight text-neutral-900">{tile.value}</span>
            <span className="truncate text-[13px] text-neutral-600" title={tile.sub}>{tile.sub}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
