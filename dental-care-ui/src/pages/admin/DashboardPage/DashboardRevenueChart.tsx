// Biểu đồ doanh thu đã thu theo tháng: năm đang xem (vùng màu) so với năm trước (nét đứt xám)
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { AdminRevenueByMonth } from '../../../types/dashboard'
import { chartTooltipStyle, formatCurrency } from './dashboardUtils'
import { EmptyWidget } from './DashboardSkeleton'

interface Props { current: AdminRevenueByMonth; previous: AdminRevenueByMonth }

export default function DashboardRevenueChart({ current, previous }: Props) {
  const now = new Date()
  const isThisYear = current.year === now.getFullYear()
  // Tháng chưa tới của năm hiện tại để trống thay vì vẽ về 0, tránh hiểu nhầm doanh thu sụt giảm
  const data = current.months.map((item, index) => ({
    label: `T${item.month}`,
    current: isThisYear && item.month > now.getMonth() + 1 ? null : item.revenue,
    previous: previous.months[index]?.revenue ?? null,
  }))
  const hasData = data.some(item => (item.current ?? 0) > 0 || (item.previous ?? 0) > 0)

  return (
    <article aria-labelledby="rev-chart-title" className="card flex flex-col gap-4 p-5 md:p-6">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h2 id="rev-chart-title" className="text-base font-medium text-neutral-900">Doanh thu đã thu theo tháng</h2>
          <p className="mt-1 text-[13px] text-neutral-500">Hoá đơn đã thanh toán, đơn vị triệu đồng</p>
        </div>
        <div className="flex items-center gap-4 text-[13px] text-neutral-600">
          <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-0.5 w-4 rounded bg-[var(--ad-done)]" />{current.year}</span>
          <span className="flex items-center gap-1.5"><span aria-hidden="true" className="w-4 border-t-2 border-dashed border-[var(--ad-prev)]" />{previous.year}</span>
        </div>
      </div>
      {!hasData ? <EmptyWidget message="Chưa có doanh thu trong hai năm này" /> : (
        <div role="img" aria-label={`Doanh thu theo tháng năm ${current.year} so với năm ${previous.year}`}>
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--color-neutral-100)" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} tick={{ fill: 'var(--color-neutral-500)' }} />
              <YAxis tickFormatter={(value: number) => `${Math.round(value / 1_000_000)}`} tickLine={false} axisLine={false} width={40} fontSize={11} tick={{ fill: 'var(--color-neutral-500)' }} />
              <Tooltip
                contentStyle={chartTooltipStyle}
                formatter={(value, name) => [value == null ? 'Chưa có' : formatCurrency(Number(value)), name === 'current' ? `Năm ${current.year}` : `Năm ${previous.year}`]}
              />
              <Line type="monotone" dataKey="previous" stroke="var(--ad-prev)" strokeWidth={2} strokeDasharray="5 5" dot={false} isAnimationActive={false} />
              <Area type="monotone" dataKey="current" stroke="var(--ad-done)" strokeWidth={2} fill="var(--ad-done)" fillOpacity={0.1} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--color-surface-raised)' }} connectNulls={false} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </article>
  )
}
