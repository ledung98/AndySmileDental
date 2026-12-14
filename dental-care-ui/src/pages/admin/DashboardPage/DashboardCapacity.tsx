// Lấp đầy lịch các ngày sắp tới: số chỗ đã đặt trên tổng chỗ mở của bác sĩ đã được duyệt lịch
import type { AdminForwardCapacity } from '../../../types/dashboard'
import { formatDayMonth } from './dashboardUtils'
import { EmptyWidget } from './DashboardSkeleton'

interface Props { data: AdminForwardCapacity }

// Ngưỡng gợi ý hành động: dưới mức thấp nên nhắn bệnh nhân tái khám, từ mức cao cân nhắc mở thêm ca
const LOW_FILL_RATE = 50
const HIGH_FILL_RATE = 90

const weekdayLabel = (isoDate: string) => {
  const day = new Date(`${isoDate}T00:00:00`).getDay()
  return day === 0 ? 'CN' : `Thứ ${day + 1}`
}

export default function DashboardCapacity({ data }: Props) {
  const hasCapacity = data.days.some(day => day.capacity > 0)

  return (
    <article aria-labelledby="capacity-title" className="card flex flex-col gap-4 p-5 md:p-6">
      <div>
        <h2 id="capacity-title" className="text-base font-medium text-ink">Lấp đầy lịch {data.days.length} ngày tới</h2>
        <p className="mt-1 text-sm text-muted">Số lịch đã đặt trên tổng chỗ mở của các bác sĩ đã duyệt lịch</p>
      </div>
      {!hasCapacity ? <EmptyWidget message="Chưa có bác sĩ nào mở lịch trong những ngày tới" /> : (
        <>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {data.days.map(day => {
              const percent = Math.min(100, Math.round(day.fillRate))
              const flag = day.capacity === 0 ? 'Chưa mở lịch' : day.fillRate >= HIGH_FILL_RATE ? 'Gần đầy' : day.fillRate < LOW_FILL_RATE ? 'Còn nhiều chỗ' : ''
              return (
                <li key={day.date} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
                  <span className="font-medium text-ink">{weekdayLabel(day.date)} {formatDayMonth(day.date)}</span>
                  <div className="h-2.5 rounded-full bg-surface-subtle" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={`Lấp đầy ${weekdayLabel(day.date)} ${formatDayMonth(day.date)}`}>
                    <div className="h-2.5 rounded-full bg-[var(--ad-done)]" style={{ width: `${percent}%` }} />
                  </div>
                  <span className="adm-num min-w-32 text-right text-muted">
                    {day.capacity > 0 ? `${day.booked}/${day.capacity} · ${percent}%` : ''}
                    {flag && <span className="ml-1.5 text-xs font-medium text-ink">{flag}</span>}
                  </span>
                </li>
              )
            })}
          </ul>
          <p className="text-xs text-muted">Dưới {LOW_FILL_RATE}% nên nhắn bệnh nhân tái khám, từ {HIGH_FILL_RATE}% trở lên cân nhắc mở thêm ca.</p>
        </>
      )}
    </article>
  )
}
