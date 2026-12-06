// Nhóm "Kỳ này phòng khám làm ăn thế nào?": bốn thẻ so với kỳ trước và biểu đồ đường theo ngày
import { ArrowDown, ArrowUp, Minus } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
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

export default function DashboardOverview({ data, periodLabel }: Props) {
  const { current, previous, change } = data
  const cards = [
    { label: 'Doanh thu đã thu', value: formatMillions(current.revenue), unit: 'tr', before: `${formatMillions(previous.revenue)} tr`, change: change.revenue, lowerIsBetter: false },
    { label: 'Lượt khám hoàn tất', value: String(current.completedVisits), unit: '', before: String(previous.completedVisits), change: change.completedVisits, lowerIsBetter: false },
    { label: 'Tỉ lệ hoàn tất', value: current.completionRate.toLocaleString('vi-VN', { maximumFractionDigits: 1 }), unit: '%', before: formatPercent(previous.completionRate), change: change.completionRate, lowerIsBetter: false },
    { label: 'Tỉ lệ vắng và hủy', value: current.lostRate.toLocaleString('vi-VN', { maximumFractionDigits: 1 }), unit: '%', before: formatPercent(previous.lostRate), change: change.lostRate, lowerIsBetter: true },
  ]
  // Đơn vị trục doanh thu: triệu đồng khi có ngày từ 1 triệu trở lên, ngược lại dùng nghìn đồng để nhãn không bị làm tròn về 0
  const maxRevenue = data.trend.reduce((max, point) => Math.max(max, point.revenue), 0)
  const useMillions = maxRevenue >= 1_000_000
  const revenueUnit = useMillions ? 'triệu đồng' : 'nghìn đồng'
  const formatRevenueTick = (value: number) => useMillions
    ? (value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })
    : Math.round(value / 1_000).toLocaleString('vi-VN')
  const hasData = data.trend.some(point => point.revenue > 0 || point.completedVisits > 0)
  const chartData = data.trend.map(point => ({ label: formatDayMonth(point.date), revenue: point.revenue, visits: point.completedVisits }))

  return (
    <section aria-labelledby="overview-title" className="flex flex-col gap-4">
      <div>
        <h2 id="overview-title" className="text-lg font-medium text-ink">Kỳ này phòng khám làm ăn thế nào?</h2>
        <p className="mt-1 text-[13px] text-muted">
          {periodLabel}, so với {formatDayMonth(data.previousFrom)} đến {formatDayMonth(data.previousTo)} (cùng số ngày, ngay trước kỳ này)
        </p>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-4">
        {cards.map(card => (
          <article key={card.label} className="card flex flex-col gap-2.5 p-5">
            <span className="text-sm font-medium text-muted">{card.label}</span>
            <span className="adm-num text-3xl font-medium leading-tight tracking-tight text-ink">
              {card.value}
              {card.unit && <span className="ml-1 text-base font-medium text-muted">{card.unit}</span>}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <ChangeChip change={card.change} lowerIsBetter={card.lowerIsBetter} />
              <span className="text-[13px] text-muted">kỳ trước {card.before}</span>
            </div>
          </article>
        ))}
      </div>

      <article aria-labelledby="overview-chart-title" className="card flex flex-col gap-4 p-5 md:p-6">
        <div className="flex flex-wrap justify-between gap-3">
          <div>
            <h3 id="overview-chart-title" className="text-base font-medium text-ink">Xu hướng theo ngày</h3>
            <p className="mt-1 text-[13px] text-muted">Doanh thu theo ngày thu tiền (trục trái, {revenueUnit}) và lượt khám hoàn tất (trục phải)</p>
          </div>
          <div className="flex items-center gap-4 text-[13px] text-muted">
            <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-0.5 w-4 rounded bg-[var(--ad-done)]" />Doanh thu</span>
            <span className="flex items-center gap-1.5"><span aria-hidden="true" className="w-4 border-t-2 border-dashed border-[var(--ad-prev)]" />Lượt khám</span>
          </div>
        </div>
        {!hasData ? <EmptyWidget message="Chưa có doanh thu hay lượt khám hoàn tất trong kỳ này" /> : (
          <div role="img" aria-label={`Doanh thu và lượt khám hoàn tất theo ngày, ${periodLabel}`}>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={chartData} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--color-neutral-100)" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} minTickGap={24} tick={{ fill: 'var(--color-neutral-500)' }} />
                <YAxis yAxisId="revenue" tickFormatter={formatRevenueTick} domain={[0, 'auto']} tickLine={false} axisLine={false} width={40} fontSize={11} tick={{ fill: 'var(--color-neutral-500)' }} />
                <YAxis yAxisId="visits" orientation="right" allowDecimals={false} domain={[0, 'auto']} tickLine={false} axisLine={false} width={28} fontSize={11} tick={{ fill: 'var(--color-neutral-500)' }} />
                <Tooltip
                  contentStyle={chartTooltipStyle}
                  formatter={(value, name) => name === 'revenue' ? [formatCurrency(Number(value)), 'Doanh thu'] : [String(value), 'Lượt khám hoàn tất']}
                />
                <Line yAxisId="revenue" type="monotone" dataKey="revenue" stroke="var(--ad-done)" strokeWidth={2} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--color-surface-raised)' }} isAnimationActive={false} />
                <Line yAxisId="visits" type="monotone" dataKey="visits" stroke="var(--ad-prev)" strokeWidth={2} strokeDasharray="5 5" dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </article>
    </section>
  )
}
