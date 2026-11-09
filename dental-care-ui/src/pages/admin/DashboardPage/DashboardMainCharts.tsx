import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { AdminBookingTrend, AdminRevenueByMonth } from '../../../types/dashboard'
import { chartTooltipStyle, formatCompactCurrency, formatCurrency } from './dashboardUtils'
import { EmptyWidget } from './DashboardSkeleton'

interface Props { revenue: AdminRevenueByMonth; trend: AdminBookingTrend }

export default function DashboardMainCharts({ revenue, trend }: Props) {
  const revenueData = revenue.months.map(item => ({ ...item, label: `T${item.month}` }))
  const trendData = trend.trends.map(item => ({ ...item, label: new Date(`${item.date}T00:00:00+07:00`).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit' }) }))
  return <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
    <section className="card"><h2 className="mb-5 text-sm font-medium text-neutral-800 dark:text-neutral-100">Doanh thu 12 tháng, {revenue.year}</h2>{revenueData.every(item => item.revenue === 0) ? <EmptyWidget message="Chưa có doanh thu trong năm này" /> : <ResponsiveContainer width="100%" height={270}><AreaChart data={revenueData}><defs><linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#14b8a6" stopOpacity={0.35}/><stop offset="95%" stopColor="#14b8a6" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="var(--color-neutral-200)" strokeDasharray="3 3" vertical={false}/><XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11}/><YAxis tickFormatter={formatCompactCurrency} tickLine={false} axisLine={false} width={48} fontSize={11}/><Tooltip contentStyle={chartTooltipStyle} formatter={(value) => [formatCurrency(Number(value)), 'Doanh thu']}/><Area type="monotone" dataKey="revenue" stroke="#14b8a6" strokeWidth={2.5} fill="url(#revenueFill)"/></AreaChart></ResponsiveContainer>}</section>
    <section className="card"><h2 className="mb-5 text-sm font-medium text-neutral-800 dark:text-neutral-100">Trạng thái lịch hẹn 7 ngày gần nhất</h2>{trendData.length === 0 ? <EmptyWidget message="Chưa có lịch hẹn trong 7 ngày qua" /> : <ResponsiveContainer width="100%" height={270}><BarChart data={trendData}><CartesianGrid stroke="var(--color-neutral-200)" strokeDasharray="3 3" vertical={false}/><XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11}/><YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} fontSize={11}/><Tooltip contentStyle={chartTooltipStyle}/><Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }}/><Bar name="Hoàn thành" dataKey="done" stackId="status" fill="#14b8a6"/><Bar name="Hủy / không đến" dataKey="cancelledOrNoShow" stackId="status" fill="#ef4444"/><Bar name="Trạng thái khác" dataKey="other" stackId="status" fill="#94a3b8" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer>}</section>
  </div>
}
