// Biểu đồ cột chồng kết quả lịch hẹn theo ngày: hoàn thành, huỷ, không đến
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { AdminBookingTrend } from '../../../types/dashboard'
import { chartTooltipStyle, formatDayMonth } from './dashboardUtils'
import { EmptyWidget } from './DashboardSkeleton'

interface Props { trend: AdminBookingTrend }

// Thứ tự cố định: màu cam nằm giữa xanh ngọc và tím hồng để hai màu cạnh nhau luôn phân biệt được
const SERIES = [
  { key: 'done', label: 'Hoàn thành', color: 'var(--ad-done)' },
  { key: 'cancelled', label: 'Huỷ', color: 'var(--ad-cancel)' },
  { key: 'noShow', label: 'Không đến', color: 'var(--ad-noshow)' },
] as const

export default function DashboardOutcomeChart({ trend }: Props) {
  // Backend cũ chỉ có cancelledOrNoShow, khi đó dồn cả vào cột Huỷ
  const data = trend.trends.map(item => ({
    label: formatDayMonth(item.date),
    done: item.done,
    cancelled: item.cancelled ?? item.cancelledOrNoShow,
    noShow: item.noShow ?? 0,
  }))
  const hasData = data.some(item => item.done + item.cancelled + item.noShow > 0)

  return (
    <article aria-labelledby="outcome-title" className="card flex flex-col gap-4 p-5 md:p-6">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h2 id="outcome-title" className="text-base font-medium text-ink">Kết quả lịch hẹn trong kỳ ({trend.days} ngày)</h2>
          <p className="mt-1 text-[13px] text-muted">Mỗi cột là một ngày khám</p>
        </div>
        <ul className="m-0 flex list-none flex-wrap items-center gap-3.5 p-0 text-[13px] text-muted">
          {SERIES.map(series => (
            <li key={series.key} className="flex items-center gap-1.5">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ background: series.color }} />
              {series.label}
            </li>
          ))}
        </ul>
      </div>
      {!hasData ? <EmptyWidget message="Chưa có lịch hẹn trong kỳ này" /> : (
        <div role="img" aria-label={`Số lịch hoàn thành, huỷ và không đến theo ngày trong kỳ ${trend.days} ngày`}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap={data.length > 60 ? '5%' : '22%'}>
              <CartesianGrid stroke="var(--color-neutral-100)" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: 'var(--color-neutral-200)' }} fontSize={11} tick={{ fill: 'var(--color-neutral-500)' }} interval="preserveStartEnd" />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} fontSize={11} tick={{ fill: 'var(--color-neutral-500)' }} />
              <Tooltip contentStyle={chartTooltipStyle} cursor={{ fill: 'var(--color-neutral-100)' }} />
              {SERIES.map((series, index) => (
                <Bar
                  key={series.key}
                  dataKey={series.key}
                  name={series.label}
                  stackId="outcome"
                  fill={series.color}
                  stroke="var(--color-surface-raised)"
                  strokeWidth={1}
                  radius={index === SERIES.length - 1 ? [4, 4, 0, 0] : 0}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </article>
  )
}
