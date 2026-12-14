// Nhóm "Kỳ này phòng khám làm ăn thế nào?": bốn thẻ so với kỳ trước và biểu đồ doanh thu theo ngày
import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp, Minus } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { AdminOverview } from '../../../types/dashboard'
import { chartTooltipStyle, formatCurrency, formatDayMonth, formatMillions } from './dashboardUtils'
import { EmptyWidget } from './DashboardSkeleton'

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
  if (change === null) return <span className={`${TONE_CLASS.neutral} adm-num`}>Chưa có kỳ trước</span>
  if (change === 0) return <span className={`${TONE_CLASS.neutral} adm-num`}><Minus size={12} aria-hidden="true" /> Không đổi</span>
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

interface ChartPoint { label: string; revenue: number; visits: number }

// Tooltip riêng để hiện doanh thu, số lượt khám và doanh thu trung bình mỗi lượt của ngày đang rê chuột
function RevenueTooltip({ active, payload }: { active?: boolean; payload?: { payload: ChartPoint }[] }) {
  const point = payload?.[0]?.payload
  if (!active || !point) return null
  return (
    <div style={chartTooltipStyle} className="px-3 py-2">
      <p className="font-medium">{point.label}</p>
      <p>Doanh thu: {formatCurrency(point.revenue)}</p>
      <p>Hoàn tất: {point.visits} ca</p>
      {point.visits > 0 && <p>Mỗi lượt: {formatCurrency(Math.round(point.revenue / point.visits))}</p>}
    </div>
  )
}

export default function DashboardOverview({ data, periodLabel }: Props) {
  const { current, previous, change } = data
  const revenueSeries = data.trend.map(point => point.revenue)
  const visitSeries = data.trend.map(point => point.completedVisits)
  // Tỉ lệ hoàn tất và tỉ lệ vắng hủy cùng chia cho số lịch đã chốt nên bù nhau, chỉ giữ tỉ lệ vắng hủy
  const cards: { label: string; group: string; value: string; unit: string; note: string; chip: ReactNode; spark?: number[]; extra?: string }[] = [
    {
      label: 'Doanh thu đã thu', group: 'Tài chính', value: formatMillions(current.revenue), unit: 'tr', note: `kỳ trước ${formatMillions(previous.revenue)} tr`,
      chip: <ChangeChip change={change.revenue} />, spark: revenueSeries,
      extra: current.completedVisits > 0 ? `Trung bình ${formatMillions(current.revenue / current.completedVisits)} tr mỗi lượt khám` : undefined,
    },
    { label: 'Lượt khám hoàn tất', group: 'Lâm sàng', value: String(current.completedVisits), unit: 'ca', note: `kỳ trước ${previous.completedVisits}`, chip: <ChangeChip change={change.completedVisits} />, spark: visitSeries },
    { label: 'Tỉ lệ vắng và hủy', group: 'Lâm sàng', value: current.lostRate.toLocaleString('vi-VN', { maximumFractionDigits: 1 }), unit: '%', note: `kỳ trước ${formatPercent(previous.lostRate)}`, chip: <ChangeChip change={change.lostRate} lowerIsBetter /> },
    { label: 'Bệnh nhân mới', group: 'Tăng trưởng', value: String(current.newPatients), unit: 'hồ sơ', note: `kỳ trước ${previous.newPatients}`, chip: <ChangeChip change={change.newPatients} /> },
  ]
  // Đơn vị trục doanh thu: triệu đồng khi có ngày từ 1 triệu trở lên, ngược lại dùng nghìn đồng để nhãn không bị làm tròn về 0
  const maxRevenue = revenueSeries.reduce((max, value) => Math.max(max, value), 0)
  const useMillions = maxRevenue >= 1_000_000
  const revenueUnit = useMillions ? 'triệu đồng' : 'nghìn đồng'
  const formatRevenueTick = (value: number) => useMillions
    ? (value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })
    : Math.round(value / 1_000).toLocaleString('vi-VN')
  const hasData = data.trend.some(point => point.revenue > 0 || point.completedVisits > 0)
  const chartData: ChartPoint[] = data.trend.map(point => ({ label: formatDayMonth(point.date), revenue: point.revenue, visits: point.completedVisits }))

  return (
    <section aria-labelledby="overview-title" className="flex flex-col gap-4">
      <div>
        <h2 id="overview-title" className="text-lg font-medium text-ink">Kỳ này phòng khám làm ăn thế nào?</h2>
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

      <article aria-labelledby="overview-chart-title" className="card flex flex-col gap-4 p-5 md:p-6">
        <div>
          <h3 id="overview-chart-title" className="text-base font-medium text-ink">Doanh thu theo ngày</h3>
          <p className="mt-1 text-sm text-muted">Theo ngày thu tiền, đơn vị {revenueUnit}. Rê chuột vào từng ngày để xem số lượt khám</p>
        </div>
        {!hasData ? <EmptyWidget message="Chưa có doanh thu hay lượt khám hoàn tất trong kỳ này" /> : (
          <div role="img" aria-label={`Doanh thu theo ngày, ${periodLabel}`}>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--color-neutral-100)" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} minTickGap={24} tick={{ fill: 'var(--color-neutral-500)' }} />
                <YAxis tickFormatter={formatRevenueTick} domain={[0, 'auto']} tickLine={false} axisLine={false} width={40} fontSize={12} tick={{ fill: 'var(--color-neutral-500)' }} />
                <Tooltip content={<RevenueTooltip />} />
                <Area type="monotone" dataKey="revenue" stroke="var(--ad-done)" strokeWidth={2} fill="var(--ad-done)" fillOpacity={0.1} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--color-surface-raised)' }} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </article>
    </section>
  )
}
