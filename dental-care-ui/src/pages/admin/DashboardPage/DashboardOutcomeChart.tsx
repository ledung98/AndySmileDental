// Tỉ lệ vắng và huỷ theo ngày: một đường kèm mức mục tiêu, ngày vượt mục tiêu được tô màu và đếm bằng chữ.
// Dùng đường tỉ lệ thay cho cột chồng vì số ca huỷ và không đến quá nhỏ so với ca hoàn thành nên cột chồng không đọc được
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { AdminBookingTrend } from '../../../types/dashboard'
import { chartTooltipStyle, formatDayMonth, LOST_RATE_TARGET } from './dashboardUtils'
import { EmptyWidget } from './DashboardSkeleton'

interface Props { trend: AdminBookingTrend }

interface DayPoint { label: string; rate: number | null; cancelled: number; noShow: number; finalized: number }

const formatRate = (value: number) => `${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`

// Tooltip riêng để hiện cả số ca huỷ và không đến, không chỉ tỉ lệ
function RateTooltip({ active, payload }: { active?: boolean; payload?: { payload: DayPoint }[] }) {
  const point = payload?.[0]?.payload
  if (!active || !point) return null
  return (
    <div style={chartTooltipStyle} className="px-3 py-2">
      <p className="font-medium">{point.label}</p>
      {point.rate === null ? <p>Chưa có lịch chốt kết quả</p> : (
        <>
          <p>Vắng và huỷ: {formatRate(point.rate)}</p>
          <p>Huỷ {point.cancelled} · Không đến {point.noShow}</p>
          {point.rate > LOST_RATE_TARGET && <p>Vượt mục tiêu {LOST_RATE_TARGET}%</p>}
        </>
      )}
    </div>
  )
}

export default function DashboardOutcomeChart({ trend }: Props) {
  // Backend cũ chỉ có cancelledOrNoShow, khi đó dồn cả vào ca huỷ
  const data: DayPoint[] = trend.trends.map(item => {
    const cancelled = item.cancelled ?? item.cancelledOrNoShow
    const noShow = item.noShow ?? 0
    const finalized = item.done + cancelled + noShow
    return { label: formatDayMonth(item.date), rate: finalized > 0 ? ((cancelled + noShow) / finalized) * 100 : null, cancelled, noShow, finalized }
  })
  const counted = data.filter(point => point.rate !== null)
  const overDays = counted.filter(point => (point.rate as number) > LOST_RATE_TARGET).length
  const maxRate = counted.reduce((max, point) => Math.max(max, point.rate as number), 0)
  const yMax = Math.max(25, Math.ceil(maxRate / 5) * 5 + 5)
  const summary = counted.length === 0 ? '' : `${overDays} trên ${counted.length} ngày vượt mục tiêu ${LOST_RATE_TARGET}%`

  return (
    <article aria-labelledby="outcome-title" className="card flex flex-col gap-4 p-5 md:p-6">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h2 id="outcome-title" className="text-base font-medium text-ink">Tỉ lệ vắng và huỷ theo ngày</h2>
          <p className="mt-1 text-sm text-muted">{summary || `Mục tiêu của phòng khám: dưới ${LOST_RATE_TARGET}%`}</p>
        </div>
        <ul className="m-0 flex list-none flex-wrap items-center gap-4 p-0 text-sm text-muted">
          <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-0.5 w-4 rounded bg-[var(--ad-done)]" />Tỉ lệ</li>
          <li className="flex items-center gap-1.5"><span aria-hidden="true" className="w-4 border-t-2 border-dashed border-[var(--ad-cancel)]" />Mục tiêu {LOST_RATE_TARGET}%</li>
          <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[var(--ad-noshow)]" />Ngày vượt</li>
        </ul>
      </div>
      {counted.length === 0 ? <EmptyWidget message="Chưa có lịch hẹn chốt kết quả trong kỳ này" /> : (
        <div role="img" aria-label={`Tỉ lệ vắng và huỷ theo ngày trong kỳ ${trend.days} ngày. ${summary}`}>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--color-neutral-100)" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} minTickGap={24} tick={{ fill: 'var(--color-neutral-500)' }} />
              <YAxis domain={[0, yMax]} tickFormatter={(value: number) => `${value}%`} tickLine={false} axisLine={false} width={40} fontSize={12} tick={{ fill: 'var(--color-neutral-500)' }} />
              <Tooltip content={<RateTooltip />} />
              <ReferenceLine y={LOST_RATE_TARGET} stroke="var(--ad-cancel)" strokeDasharray="5 4" strokeWidth={1.5} />
              <Line
                type="monotone"
                dataKey="rate"
                stroke="var(--ad-done)"
                strokeWidth={2}
                connectNulls
                isAnimationActive={false}
                dot={(props: { cx?: number; cy?: number; index?: number; payload?: DayPoint }) => {
                  const { cx, cy, index, payload } = props
                  if (cx === undefined || cy === undefined || !payload || payload.rate === null) return <g key={`dot-${index}`} />
                  const over = payload.rate > LOST_RATE_TARGET
                  return <circle key={`dot-${index}`} cx={cx} cy={cy} r={over ? 5 : 3} fill={over ? 'var(--ad-noshow)' : 'var(--ad-done)'} stroke="var(--color-surface-raised)" strokeWidth={1.5} />
                }}
                activeDot={{ r: 6, strokeWidth: 2, stroke: 'var(--color-surface-raised)' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </article>
  )
}
