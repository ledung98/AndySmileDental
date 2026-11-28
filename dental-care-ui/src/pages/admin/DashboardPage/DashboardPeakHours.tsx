// Heatmap giờ cao điểm: số lịch hẹn trung bình mỗi giờ theo thứ trong tuần, giúp xếp ca bác sĩ
import { useState } from 'react'
import type { AdminPeakHours } from '../../../types/dashboard'
import { EmptyWidget } from './DashboardSkeleton'

interface Props { data: AdminPeakHours }

const DAYS = [
  { value: 1, label: 'Thứ 2' },
  { value: 2, label: 'Thứ 3' },
  { value: 3, label: 'Thứ 4' },
  { value: 4, label: 'Thứ 5' },
  { value: 5, label: 'Thứ 6' },
  { value: 6, label: 'Thứ 7' },
  { value: 7, label: 'CN' },
]
const HOURS = Array.from({ length: 12 }, (_, index) => index + 8)

// Chia mức màu theo tỉ lệ với ô cao nhất, mức 0 chỉ dành cho ô không có lịch
const levelOf = (value: number, max: number) => {
  if (value <= 0 || max <= 0) return 0
  return Math.min(5, Math.max(1, Math.ceil((value / max) * 5)))
}

export default function DashboardPeakHours({ data }: Props) {
  const [hovered, setHovered] = useState<string | null>(null)
  const lookup = new Map(data.cells.map(cell => [`${cell.dayOfWeek}-${cell.hour}`, cell.average]))
  const max = Math.max(0, ...data.cells.map(cell => cell.average))
  // Ẩn Chủ nhật nếu phòng khám không có lịch ngày này
  const days = DAYS.filter(day => day.value !== 7 || data.cells.some(cell => cell.dayOfWeek === 7))
  const peak = data.cells.reduce<{ day: number; hour: number; avg: number } | null>((best, cell) =>
    !best || cell.average > best.avg ? { day: cell.dayOfWeek, hour: cell.hour, avg: cell.average } : best, null)
  const peakLabel = peak ? `${DAYS.find(day => day.value === peak.day)?.label ?? ''} lúc ${peak.hour}h` : ''

  return (
    <article aria-labelledby="peak-title" className="card flex flex-col gap-4 p-5 md:p-6">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h2 id="peak-title" className="text-base font-medium text-neutral-900">Giờ cao điểm</h2>
          <p className="mt-1 text-[13px] text-neutral-500">Số lịch hẹn trung bình mỗi giờ, {data.weeks} tuần gần nhất</p>
        </div>
        {peak && <span className="self-start text-[13px] text-neutral-600">Đông nhất: <span className="font-medium text-neutral-900">{peakLabel}</span></span>}
      </div>
      {max === 0 ? <EmptyWidget message={`Chưa có lịch hẹn trong ${data.weeks} tuần qua`} /> : (
        <>
          <div className="overflow-x-auto">
            <div role="grid" aria-label="Số lịch hẹn trung bình theo thứ và giờ" className="grid min-w-[520px] grid-cols-[44px_repeat(12,minmax(0,1fr))] gap-[3px] text-[11px] text-neutral-500">
              <span role="presentation" />
              {HOURS.map(hour => <span key={hour} role="columnheader" className="adm-num pb-1 text-center">{hour}h</span>)}
              {days.map(day => (
                <div key={day.value} role="row" className="contents">
                  <span role="rowheader" className="flex items-center">{day.label}</span>
                  {HOURS.map(hour => {
                    const key = `${day.value}-${hour}`
                    const value = lookup.get(key) ?? 0
                    const text = `${day.label}, ${hour}h: ${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} lịch mỗi tuần`
                    return (
                      <span
                        key={key}
                        role="gridcell"
                        tabIndex={0}
                        aria-label={text}
                        onMouseEnter={() => setHovered(text)}
                        onMouseLeave={() => setHovered(null)}
                        onFocus={() => setHovered(text)}
                        onBlur={() => setHovered(null)}
                        className={`adm-heat-${levelOf(value, max)} h-7 rounded-md outline-offset-2 hover:ring-2 hover:ring-[var(--ad-accent)] focus-visible:outline-2 focus-visible:outline-[var(--ad-accent)]`}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-500">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span>Ít</span>
              {[0, 1, 2, 3, 4, 5].map(level => <span key={level} className={`adm-heat-${level} h-2.5 w-5 rounded-[3px]`} />)}
              <span>Nhiều</span>
            </div>
            <span aria-live="polite" className="adm-num min-h-4 text-neutral-700">{hovered ?? 'Rê chuột hoặc chọn một ô để xem số lịch'}</span>
          </div>
        </>
      )}
    </article>
  )
}
