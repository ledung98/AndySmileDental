import { useEffect, useState } from 'react'
import { getAdminActivity, getAdminInsights, getAdminMainCharts, getAdminStatCards } from '../../../api/dashboardApi'
import PageHeader from '../../../components/ui/PageHeader'
import type { AdminBookingTrend, AdminBookingTypeDistribution, AdminCompletionRate, AdminPatientSummary, AdminPendingInvoices, AdminRecentActivity, AdminRevenueByMonth, AdminRevenueSummary, AdminTodaySummary, AdminTopDoctors, AdminTopServices } from '../../../types/dashboard'
import DashboardActivity from './DashboardActivity'
import DashboardInsights from './DashboardInsights'
import DashboardMainCharts from './DashboardMainCharts'
import { ErrorWidget, WidgetSkeleton } from './DashboardSkeleton'
import DashboardStatCards from './DashboardStatCards'

type StatData = [AdminTodaySummary, AdminRevenueSummary, AdminPatientSummary, AdminCompletionRate]
type ChartData = [AdminRevenueByMonth, AdminBookingTrend]
type InsightData = [AdminTopServices, AdminBookingTypeDistribution, AdminTopDoctors]
type ActivityData = [AdminPendingInvoices, AdminRecentActivity]
type DashboardSection = 'stats' | 'charts' | 'insights' | 'activity'

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<StatData | null>(null)
  const [charts, setCharts] = useState<ChartData | null>(null)
  const [insights, setInsights] = useState<InsightData | null>(null)
  const [activity, setActivity] = useState<ActivityData | null>(null)
  const [errors, setErrors] = useState<DashboardSection[]>([])

  useEffect(() => {
    let active = true
    const fail = (section: DashboardSection) => active && setErrors(current => [...current, section])
    getAdminStatCards().then(data => active && setStats(data)).catch(() => fail('stats'))
    getAdminMainCharts(new Date().getFullYear()).then(data => active && setCharts(data)).catch(() => fail('charts'))
    getAdminInsights().then(data => active && setInsights(data)).catch(() => fail('insights'))
    getAdminActivity().then(data => active && setActivity(data)).catch(() => fail('activity'))
    return () => { active = false }
  }, [])

  const hasError = (section: DashboardSection) => errors.includes(section)
  return <div className="space-y-6 animate-fadeIn">
    <PageHeader breadcrumb={[{ label: 'Admin' }]} title="Tổng quan hệ thống" subtitle={new Date().toLocaleDateString('vi-VN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}/>

    {stats ? <DashboardStatCards data={stats}/> : hasError('stats') ? <ErrorWidget message="Không thể tải số liệu tổng quan. Vui lòng tải lại trang."/> : <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <WidgetSkeleton key={index} height="h-40"/>)}</div>}

    {charts ? <DashboardMainCharts revenue={charts[0]} trend={charts[1]}/> : hasError('charts') ? <ErrorWidget message="Không thể tải biểu đồ xu hướng."/> : <div className="grid grid-cols-1 gap-4 xl:grid-cols-2"><WidgetSkeleton height="h-80"/><WidgetSkeleton height="h-80"/></div>}

    {insights ? <DashboardInsights services={insights[0]} distribution={insights[1]} doctors={insights[2]}/> : hasError('insights') ? <ErrorWidget message="Không thể tải dữ liệu phân tích."/> : <div className="grid grid-cols-1 gap-4 xl:grid-cols-3"><WidgetSkeleton height="h-80"/><WidgetSkeleton height="h-80"/><WidgetSkeleton height="h-80"/></div>}

    {activity ? <DashboardActivity invoices={activity[0]} activity={activity[1]}/> : hasError('activity') ? <ErrorWidget message="Không thể tải invoice và hoạt động gần đây."/> : <div className="grid grid-cols-1 gap-4 xl:grid-cols-2"><WidgetSkeleton height="h-72"/><WidgetSkeleton height="h-72"/></div>}
  </div>
}
