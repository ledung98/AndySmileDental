// Doanh thu theo ngày trong kỳ đang chọn, lấy từ dữ liệu tổng quan theo kỳ; chú thích kèm số lượt khám hoàn tất
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { AdminOverview } from '../../../types/dashboard'
import { chartTooltipStyle, formatCurrency, formatDayMonth } from './dashboardUtils'
import { EmptyWidget } from './DashboardSkeleton'

interface Props { data: AdminOverview; periodLabel: string }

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

export default function DashboardDailyRevenueChart({ data, periodLabel }: Props) {
  // Đơn vị trục doanh thu: triệu đồng khi có ngày từ 1 triệu trở lên, ngược lại dùng nghìn đồng để nhãn không bị làm tròn về 0
  const maxRevenue = data.trend.reduce((max, point) => Math.max(max, point.revenue), 0)
  const useMillions = maxRevenue >= 1_000_000
  const revenueUnit = useMillions ? 'triệu đồng' : 'nghìn đồng'
  const formatRevenueTick = (value: number) => useMillions
    ? (value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })
    : Math.round(value / 1_000).toLocaleString('vi-VN')
  const hasData = data.trend.some(point => point.revenue > 0 || point.completedVisits > 0)
  const chartData: ChartPoint[] = data.trend.map(point => ({ label: formatDayMonth(point.date), revenue: point.revenue, visits: point.completedVisits }))

  return (
    <section aria-labelledby="daily-rev-title" className="flex flex-col gap-4">
      <div>
        <h3 id="daily-rev-title" className="text-base font-medium text-ink">Doanh thu theo ngày</h3>
        <p className="mt-1 text-sm text-muted">{periodLabel}, theo ngày thu tiền, đơn vị {revenueUnit}</p>
      </div>
      {!hasData ? <EmptyWidget message="Doanh thu và lượt khám hoàn tất trong kỳ: trống" /> : (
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
    </section>
  )
}
