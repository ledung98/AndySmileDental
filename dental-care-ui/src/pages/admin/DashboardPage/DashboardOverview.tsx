// Nhóm chỉ số chính trong kỳ: bốn thẻ so với kỳ trước. Biểu đồ doanh thu theo ngày nằm trong cụm Doanh thu
import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp, Minus } from 'lucide-react'
import type { AdminOverview } from '../../../types/dashboard'
import { formatDayMonth, formatMillions } from './dashboardUtils'

interface Props { data: AdminOverview; periodLabel: string }

type Tone = 'good' | 'crit' | 'neutral'

const TONE_CLASS: Record<Tone, string> = {
  good: 'badge badge-success',
  crit: 'badge badge-danger',
  neutral: 'badge badge-neutral',
}

const formatPercent = (value: number) => `${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`

// Chip so sánh: mũi tên kèm chữ, không chỉ dựa vào màu. lowerIsBetter đảo màu cho chỉ số xấu như tỉ lệ vắng và hủy
function ChangeChip({ change, lowerIsBetter = false }: { change: number | null; lowerIsBetter?: boolean }) {
  if (change === null) return <span className={`${TONE_CLASS.neutral} adm-num`}>Số liệu kỳ trước: trống</span>
  if (change === 0) return <span className={`${TONE_CLASS.neutral} adm-num`}><Minus size={12} aria-hidden="true" /> Ngang kỳ trước</span>
  const up = change > 0
  const good = lowerIsBetter ? !up : up
  const Icon = up ? ArrowUp : ArrowDown
  return (
    <span className={`${TONE_CLASS[good ? 'good' : 'crit']} adm-num`}>
      <Icon size={12} aria-hidden="true" />
      {up ? 'Tăng' : 'Giảm'} {formatPercent(Math.abs(change))}
    </span>
  )
}

// Đường mini theo ngày trong thẻ, chỉ để thấy hướng đi của kỳ nên không có trục và bị ẩn với trình đọc màn hình
function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null
  const width = 96
  const height = 32
  const min = Math.min(...values)
  const range = Math.max(...values) - min || 1
  const points = values.map((value, index) => `${(2 + (index / (values.length - 1)) * (width - 4)).toFixed(1)},${(height - 3 - ((value - min) / range) * (height - 6)).toFixed(1)}`).join(' ')
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="shrink-0">
      <polyline fill="none" stroke="var(--ad-done)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" points={points} />
    </svg>
  )
}

export default function DashboardOverview({ data, periodLabel }: Props) {
  const { current, previous, change } = data
  const revenueSeries = data.trend.map(point => point.revenue)
  const visitSeries = data.trend.map(point => point.completedVisits)
  // Tỉ lệ hoàn tất và tỉ lệ vắng hủy cùng chia cho số lịch đã chốt nên bù nhau, chỉ giữ tỉ lệ vắng hủy
  const cards: { label: string; group: string; value: string; unit: string; note: string; chip: ReactNode; spark?: number[]; extra?: string }[] = [
    {
      label: 'Doanh thu đã thu', group: 'Doanh thu', value: formatMillions(current.revenue), unit: 'tr', note: `kỳ trước ${formatMillions(previous.revenue)} tr`,
      chip: <ChangeChip change={change.revenue} />, spark: revenueSeries,
      extra: current.completedVisits > 0 ? `Bình quân ${formatMillions(current.revenue / current.completedVisits)} tr mỗi lượt khám` : undefined,
    },
    { label: 'Lượt khám hoàn tất', group: 'Lâm sàng', value: String(current.completedVisits), unit: 'ca', note: `kỳ trước ${previous.completedVisits}`, chip: <ChangeChip change={change.completedVisits} />, spark: visitSeries },
    { label: 'Tỉ lệ vắng và hủy', group: 'Lâm sàng', value: current.lostRate.toLocaleString('vi-VN', { maximumFractionDigits: 1 }), unit: '%', note: `kỳ trước ${formatPercent(previous.lostRate)}`, chip: <ChangeChip change={change.lostRate} lowerIsBetter /> },
    { label: 'Bệnh nhân mới', group: 'Tăng trưởng', value: String(current.newPatients), unit: 'hồ sơ', note: `kỳ trước ${previous.newPatients}`, chip: <ChangeChip change={change.newPatients} /> },
  ]

  return (
    <section aria-labelledby="overview-title" className="flex flex-col gap-4">
      <div>
        <h2 id="overview-title" className="text-lg font-medium text-ink">Chỉ số chính trong kỳ</h2>
        <p className="mt-1 text-sm text-muted">
          {periodLabel}, so với {formatDayMonth(data.previousFrom)} đến {formatDayMonth(data.previousTo)} (cùng số ngày, ngay trước kỳ này)
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(card => (
          <article key={card.label} className="card flex flex-col gap-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-muted">{card.label}</span>
              <span className="badge badge-neutral">{card.group}</span>
            </div>
            <div className="flex items-end justify-between gap-3">
              <span className="adm-num text-3xl font-medium leading-tight tracking-tight text-ink">
                {card.value}
                {card.unit && <span className="ml-1 text-base font-medium text-muted">{card.unit}</span>}
              </span>
              {card.spark && <Sparkline values={card.spark} />}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {card.chip}
              <span className="text-sm text-muted">{card.note}</span>
            </div>
            {card.extra && <span className="text-xs text-muted">{card.extra}</span>}
          </article>
        ))}
      </div>
    </section>
  )
}
