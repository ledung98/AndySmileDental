import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CalendarRange, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getAdminActivity, getAdminInsights, getAdminMainCharts, getAdminStatCards } from '../../../api/dashboardApi'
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

const getGreeting = () => {
  const hour = new Date().getHours()
  if (hour < 11) return 'Chào buổi sáng'
  if (hour < 14) return 'Chào buổi trưa'
  if (hour < 18) return 'Chào buổi chiều'
  return 'Chào buổi tối'
}

export default function AdminDashboardPage() {
  const currentYear = new Date().getFullYear()
  const [stats, setStats] = useState<StatData | null>(null)
  const [charts, setCharts] = useState<ChartData | null>(null)
  const [insights, setInsights] = useState<InsightData | null>(null)
  const [activity, setActivity] = useState<ActivityData | null>(null)
  const [errors, setErrors] = useState<DashboardSection[]>([])
  const [loadingSections, setLoadingSections] = useState<DashboardSection[]>([])
  const [trendDays, setTrendDays] = useState(7)
  const [revenueYear, setRevenueYear] = useState(currentYear)
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null)

  const setSectionLoading = (section: DashboardSection, loading: boolean) => {
    setLoadingSections(current => loading ? [...new Set([...current, section])] : current.filter(item => item !== section))
  }

  // Tải độc lập từng nhóm widget để một API lỗi không làm mất toàn bộ dashboard.
  const loadSection = useCallback(async (section: DashboardSection) => {
    setSectionLoading(section, true)
    setErrors(current => current.filter(item => item !== section))
    try {
      if (section === 'stats') setStats(await getAdminStatCards())
      if (section === 'charts') setCharts(await getAdminMainCharts(revenueYear, trendDays))
      if (section === 'insights') setInsights(await getAdminInsights())
      if (section === 'activity') setActivity(await getAdminActivity())
      setLastUpdatedAt(new Date())
    } catch {
      setErrors(current => current.includes(section) ? current : [...current, section])
    } finally {
      setSectionLoading(section, false)
    }
  }, [revenueYear, trendDays])

  // Làm mới đồng thời các nhóm dữ liệu bằng đúng filter đang chọn.
  const refreshDashboard = useCallback(() => {
    void Promise.all((['stats', 'charts', 'insights', 'activity'] as DashboardSection[]).map(loadSection))
  }, [loadSection])

  useEffect(() => {
    refreshDashboard()
  }, [refreshDashboard])

  const isLoading = loadingSections.length > 0
  const hasError = (section: DashboardSection) => errors.includes(section)
  const isSectionLoading = (section: DashboardSection) => loadingSections.includes(section)
  const overdueInvoices = useMemo(() => activity?.[0].invoices.filter(invoice => (lastUpdatedAt?.getTime() ?? 0) - new Date(invoice.pendingSince).getTime() > 7_200_000).length ?? 0, [activity, lastUpdatedAt])
  const noShowCount = stats?.[3].noShowAppointmentsThisMonth ?? 0

  return <div className="space-y-6 animate-fadeIn">
    <header className="card">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <p className="mb-1 text-xs font-medium uppercase tracking-[0.14em] text-dental-600">Tổng quan quản trị</p>
          <h1 className="text-2xl font-medium text-neutral-900 dark:text-neutral-50">{getGreeting()}, đây là tình hình phòng khám</h1>
          <p className="mt-1 text-sm text-neutral-500">Theo dõi vận hành và các chỉ số cần xử lý trong ngày.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <label className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
            <CalendarRange size={17} aria-hidden="true" />
            <span className="sr-only">Khoảng thời gian xu hướng lịch hẹn</span>
            <select value={trendDays} onChange={event => setTrendDays(Number(event.target.value))} className="min-w-0 flex-1 rounded-xl border border-neutral-200 bg-surface-raised px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-dental-400 sm:flex-none">
              <option value={7}>7 ngày gần nhất</option>
              <option value={14}>14 ngày gần nhất</option>
              <option value={30}>30 ngày gần nhất</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Năm doanh thu</span>
            <select value={revenueYear} onChange={event => setRevenueYear(Number(event.target.value))} className="w-full rounded-xl border border-neutral-200 bg-surface-raised px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-dental-400 sm:w-auto">
              {[currentYear, currentYear - 1, currentYear - 2].map(year => <option key={year} value={year}>Doanh thu {year}</option>)}
            </select>
          </label>
          <button type="button" onClick={refreshDashboard} disabled={isLoading} className="btn btn-secondary justify-center disabled:cursor-not-allowed disabled:opacity-60" aria-label="Làm mới dữ liệu tổng quan">
            <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} aria-hidden="true" />
            {isLoading ? 'Đang cập nhật' : 'Làm mới'}
          </button>
        </div>
      </div>
      <div className="mt-5 flex flex-col gap-2 border-t border-neutral-200 pt-4 text-xs text-neutral-500 sm:flex-row sm:items-center sm:justify-between">
        <span>Dữ liệu theo múi giờ Asia/Ho_Chi_Minh</span>
        <span aria-live="polite">{lastUpdatedAt ? `Cập nhật lúc ${lastUpdatedAt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}, ${lastUpdatedAt.toLocaleDateString('vi-VN')}` : 'Đang đồng bộ dữ liệu'}</span>
      </div>
    </header>

    {(overdueInvoices > 0 || noShowCount > 0) && <section className="card border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900/50 dark:bg-amber-950/20" aria-labelledby="dashboard-attention-title">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"><AlertTriangle size={19} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <h2 id="dashboard-attention-title" className="text-sm font-medium text-neutral-900 dark:text-neutral-50">Cần chú ý</h2>
          <div className="mt-1 flex flex-col gap-1 text-sm text-neutral-600 dark:text-neutral-300 sm:flex-row sm:flex-wrap sm:gap-x-5">
            {overdueInvoices > 0 && <Link to="/admin/cashier" className="font-medium text-amber-800 hover:underline dark:text-amber-300">{overdueInvoices} hóa đơn trong danh sách gần nhất đã chờ quá 2 giờ</Link>}
            {noShowCount > 0 && <Link to="/admin/bookings" className="font-medium text-amber-800 hover:underline dark:text-amber-300">{noShowCount} lịch không đến trong tháng này</Link>}
          </div>
        </div>
      </div>
    </section>}

    {stats && !isSectionLoading('stats') ? <DashboardStatCards data={stats}/> : hasError('stats') ? <ErrorWidget message="Không thể tải số liệu tổng quan." onRetry={() => void loadSection('stats')}/> : <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <WidgetSkeleton key={index} height="h-40"/>)}</div>}
    {charts && !isSectionLoading('charts') ? <DashboardMainCharts revenue={charts[0]} trend={charts[1]}/> : hasError('charts') ? <ErrorWidget message="Không thể tải biểu đồ xu hướng." onRetry={() => void loadSection('charts')}/> : <div className="grid grid-cols-1 gap-4 xl:grid-cols-2"><WidgetSkeleton height="h-80"/><WidgetSkeleton height="h-80"/></div>}
    {insights && !isSectionLoading('insights') ? <DashboardInsights services={insights[0]} distribution={insights[1]} doctors={insights[2]}/> : hasError('insights') ? <ErrorWidget message="Không thể tải dữ liệu phân tích." onRetry={() => void loadSection('insights')}/> : <div className="grid grid-cols-1 gap-4 xl:grid-cols-3"><WidgetSkeleton height="h-80"/><WidgetSkeleton height="h-80"/><WidgetSkeleton height="h-80"/></div>}
    {activity && !isSectionLoading('activity') ? <DashboardActivity invoices={activity[0]} activity={activity[1]}/> : hasError('activity') ? <ErrorWidget message="Không thể tải hóa đơn và hoạt động gần đây." onRetry={() => void loadSection('activity')}/> : <div className="grid grid-cols-1 gap-4 xl:grid-cols-2"><WidgetSkeleton height="h-72"/><WidgetSkeleton height="h-72"/></div>}
  </div>
}
