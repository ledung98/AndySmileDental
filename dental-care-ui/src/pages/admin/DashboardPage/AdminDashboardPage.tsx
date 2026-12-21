// Dashboard Admin v2: nhịp hôm nay, chỉ số và xu hướng theo kỳ, giờ cao điểm, dịch vụ, điều trị dài hạn, bác sĩ, rồi việc cần xử lý ở cuối trang
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { RefreshCw } from 'lucide-react'
import {
  getAdminActionItems,
  getAdminBookingTrendInRange,
  getAdminOperations,
  getAdminForwardCapacity,
  getAdminOverview,
  getAdminQualitySummary,
  getAdminPeakHours,
  getAdminPendingInvoices,
  getAdminRevenueByMonth,
  getAdminServiceRevenue,
  getAdminDoctorProductivity,
  getAdminTreatmentSummary,
} from '../../../api/dashboardApi'
import type {
  AdminActionItems,
  AdminBookingTrend,
  AdminForwardCapacity,
  AdminOperationsToday,
  AdminOverview,
  AdminPeakHours,
  AdminQualitySummary,
  AdminPendingInvoices,
  AdminPendingSummary,
  AdminRevenueByMonth,
  AdminServiceRevenue,
  AdminDoctorProductivity,
  AdminTreatmentSummary,
} from '../../../types/dashboard'
import DashboardActionItems from './DashboardActionItems'
import DashboardCapacity from './DashboardCapacity'
import DashboardQuality from './DashboardQuality'
import DashboardDoctors from './DashboardDoctors'
import DashboardOutcomeChart from './DashboardOutcomeChart'
import DashboardOverview from './DashboardOverview'
import { currentMonthValue, RANGE_OPTIONS, resolveRange } from './dashboardRange'
import type { RangeKey } from './dashboardRange'
import DashboardPeakHours from './DashboardPeakHours'
import DashboardRevenueChart from './DashboardRevenueChart'
import DashboardDailyRevenueChart from './DashboardDailyRevenueChart'
import DashboardServiceRevenue from './DashboardServiceRevenue'
import { ErrorWidget, WidgetSkeleton } from './DashboardSkeleton'
import DashboardTodayStrip from './DashboardTodayStrip'
import DashboardTreatment from './DashboardTreatment'
import './adminDashboard.css'

interface DashboardData {
  overview: AdminOverview
  operations: [AdminOperationsToday, AdminPendingSummary]
  capacity: AdminForwardCapacity
  quality: AdminQualitySummary
  revenue: [AdminRevenueByMonth, AdminRevenueByMonth]
  trend: AdminBookingTrend
  peak: AdminPeakHours
  services: AdminServiceRevenue
  treatment: AdminTreatmentSummary
  doctors: AdminDoctorProductivity
  actions: [AdminActionItems, AdminPendingInvoices]
}

type Section = keyof DashboardData
const SECTIONS: Section[] = ['overview', 'operations', 'capacity', 'quality', 'revenue', 'trend', 'peak', 'services', 'treatment', 'doctors', 'actions']

// Kiểu hiển thị của cụm doanh thu: một biểu đồ, hoặc cả ba cùng lúc
type RevenueView = 'day' | 'month' | 'service' | 'all'
const REVENUE_VIEWS: { key: RevenueView; label: string }[] = [
  { key: 'day', label: 'Theo ngày' },
  { key: 'month', label: 'Theo tháng' },
  { key: 'service', label: 'Theo dịch vụ' },
  { key: 'all', label: 'Tất cả' },
]

// Khung con bên trong ô nhóm, giúp tách các biểu đồ trong cùng một ô
const PANEL = 'rounded-xl border border-line p-4 md:p-5'

export default function AdminDashboardPage() {
  const [data, setData] = useState<Partial<DashboardData>>({})
  const [errors, setErrors] = useState<Section[]>([])
  const [loading, setLoading] = useState<Section[]>([])
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null)
  // Bộ lọc thời gian dùng chung cho nhóm tổng quan và bảng bác sĩ
  const [rangeKey, setRangeKey] = useState<RangeKey>('thisMonth')
  const [pickedMonth, setPickedMonth] = useState(currentMonthValue())
  const [revenueView, setRevenueView] = useState<RevenueView>('all')
  const range = resolveRange(rangeKey, pickedMonth)
  const { from: rangeFrom, to: rangeTo } = range
  // Biểu đồ doanh thu theo tháng lấy năm của ngày bắt đầu kỳ
  const revenueYear = Number(rangeFrom.slice(0, 4))

  // Gọi API tương ứng của từng khối, một bộ lọc thời gian duy nhất điều khiển tổng quan, doanh thu theo tháng,
  // kết quả lịch hẹn và bác sĩ
  const fetchSection = useCallback(async (section: Section): Promise<DashboardData[Section]> => {
    switch (section) {
      case 'overview': return getAdminOverview(rangeFrom, rangeTo)
      case 'operations': return getAdminOperations()
      case 'capacity': return getAdminForwardCapacity(7)
      case 'quality': return getAdminQualitySummary(rangeFrom, rangeTo)
      case 'revenue': return Promise.all([getAdminRevenueByMonth(revenueYear), getAdminRevenueByMonth(revenueYear - 1)])
      case 'trend': return getAdminBookingTrendInRange(rangeFrom, rangeTo)
      case 'peak': return getAdminPeakHours(4)
      case 'services': return getAdminServiceRevenue(6)
      case 'treatment': return getAdminTreatmentSummary(3)
      case 'doctors': return getAdminDoctorProductivity(rangeFrom, rangeTo)
      case 'actions': return Promise.all([getAdminActionItems(), getAdminPendingInvoices(10)])
    }
  }, [revenueYear, rangeFrom, rangeTo])

  // Tải độc lập từng khối để một API lỗi không làm mất toàn bộ dashboard
  const loadSection = useCallback(async (section: Section) => {
    setLoading(current => [...new Set([...current, section])])
    setErrors(current => current.filter(item => item !== section))
    try {
      const value = await fetchSection(section)
      setData(current => ({ ...current, [section]: value }))
      setLastUpdatedAt(new Date())
    } catch {
      setErrors(current => current.includes(section) ? current : [...current, section])
    } finally {
      setLoading(current => current.filter(item => item !== section))
    }
  }, [fetchSection])

  const refreshAll = useCallback(() => {
    void Promise.all(SECTIONS.map(loadSection))
  }, [loadSection])

  // Lần đầu tải toàn bộ; sau đó đổi bộ lọc chỉ tải lại đúng biểu đồ liên quan
  const mountedRef = useRef(false)
  useEffect(() => {
    if (mountedRef.current) return
    mountedRef.current = true
    refreshAll()
  }, [refreshAll])
  const rangeReadyRef = useRef(false)
  useEffect(() => {
    if (!rangeReadyRef.current) { rangeReadyRef.current = true; return }
    void loadSection('overview')
    void loadSection('trend')
    void loadSection('doctors')
    void loadSection('quality')
  }, [rangeFrom, rangeTo]) // eslint-disable-line react-hooks/exhaustive-deps
  const revenueReadyRef = useRef(false)
  useEffect(() => {
    if (!revenueReadyRef.current) { revenueReadyRef.current = true; return }
    void loadSection('revenue')
  }, [revenueYear]) // eslint-disable-line react-hooks/exhaustive-deps

  const isLoading = loading.length > 0

  // Hiển thị khối khi có dữ liệu, thông báo lỗi kèm nút thử lại khi API lỗi, skeleton khi đang tải lần đầu
  const renderSection = (section: Section, skeletonHeight: string, errorMessage: string, render: () => ReactNode) => {
    if (errors.includes(section)) return <ErrorWidget message={errorMessage} onRetry={() => void loadSection(section)} />
    if (!data[section]) return <WidgetSkeleton height={skeletonHeight} />
    return render()
  }

  const operations = data.operations

  return (
    <div className="adm-dash space-y-6 animate-fadeIn">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--ad-accent-soft)] text-[var(--ad-accent)]">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7.5 3.5c-2.2 0-3.8 1.7-3.8 4.2 0 2.4.8 4.3 1.4 6.6.5 2 .8 5.9 2.4 6.2 1.3.2 1.6-2.6 2.1-4.4.3-1.1.9-1.9 2.4-1.9s2.1.8 2.4 1.9c.5 1.8.8 4.6 2.1 4.4 1.6-.3 1.9-4.2 2.4-6.2.6-2.3 1.4-4.2 1.4-6.6 0-2.5-1.6-4.2-3.8-4.2-1.7 0-2.6 1-4.5 1s-2.8-1-4.5-1z" /></svg>
          </span>
          <div>
            <p className="text-[13px] font-medium text-muted" aria-live="polite">
              {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
              {lastUpdatedAt && ` · cập nhật ${lastUpdatedAt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`}
            </p>
            <h1 className="mt-0.5 text-2xl font-medium tracking-tight text-ink">Tổng quan phòng khám</h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={refreshAll} className="btn btn-secondary min-h-11">
            <RefreshCw size={16} className={isLoading ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden="true" />
            {isLoading ? 'Đang cập nhật' : 'Làm mới'}
          </button>
        </div>
      </header>

      <div role="group" aria-label="Bộ lọc thời gian" className="flex flex-wrap items-center gap-2">
        <div className="flex max-w-full flex-wrap gap-1 rounded-xl border border-line bg-surface-raised p-1">
          {RANGE_OPTIONS.map(option => (
            <button
              key={option.key}
              type="button"
              aria-pressed={rangeKey === option.key}
              onClick={() => setRangeKey(option.key)}
              className={`min-h-9 rounded-lg px-3 text-sm font-medium transition-colors ${rangeKey === option.key ? 'bg-[var(--ad-accent-soft)] text-[var(--ad-accent)]' : 'text-muted hover:text-ink'}`}
            >
              {option.label}
            </button>
          ))}
        </div>
        {rangeKey === 'pickMonth' && (
          <label className="flex items-center gap-2 text-sm text-muted">
            <span>Tháng</span>
            <input
              type="month"
              value={pickedMonth}
              max={currentMonthValue()}
              onChange={event => event.target.value && setPickedMonth(event.target.value)}
              className="form-input min-h-11 w-auto py-2"
            />
          </label>
        )}
      </div>

      {renderSection('operations', 'h-40', 'Không thể tải tình hình vận hành hôm nay.', () => operations && <DashboardTodayStrip operations={operations[0]} pending={operations[1]} />)}

      {renderSection('overview', 'h-96', 'Không thể tải tổng quan theo kỳ.', () => data.overview && <DashboardOverview data={data.overview} periodLabel={range.label} />)}

      <div className="grid grid-cols-1 gap-4">
        <article aria-labelledby="revenue-group-title" className="card flex flex-col gap-6 p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="revenue-group-title" className="text-lg font-medium text-ink">Doanh thu</h2>
            <div role="group" aria-label="Kiểu hiển thị doanh thu" className="flex max-w-full flex-wrap gap-1 rounded-xl border border-line bg-surface-raised p-1">
              {REVENUE_VIEWS.map(option => (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={revenueView === option.key}
                  onClick={() => setRevenueView(option.key)}
                  className={`min-h-9 rounded-lg px-3 text-sm font-medium transition-colors ${revenueView === option.key ? 'bg-[var(--ad-accent-soft)] text-[var(--ad-accent)]' : 'text-muted hover:text-ink'}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          {/* Tất cả: theo ngày và theo tháng đặt cạnh nhau, theo dịch vụ ở hàng dưới, cùng trong một cụm */}
          <div className={revenueView === 'all' ? 'grid grid-cols-1 items-stretch gap-4 xl:grid-cols-2' : 'grid grid-cols-1 gap-4'}>
            {(revenueView === 'day' || revenueView === 'all') && (
              <div className={PANEL}>
                {renderSection('overview', 'h-80', 'Không thể tải doanh thu theo ngày.', () => data.overview && <DashboardDailyRevenueChart data={data.overview} periodLabel={range.label} />)}
              </div>
            )}
            {(revenueView === 'month' || revenueView === 'all') && (
              <div className={PANEL}>
                {renderSection('revenue', 'h-80', 'Không thể tải biểu đồ doanh thu.', () => data.revenue && <DashboardRevenueChart current={data.revenue[0]} previous={data.revenue[1]} />)}
              </div>
            )}
            {(revenueView === 'service' || revenueView === 'all') && (
              <div className={revenueView === 'all' ? `${PANEL} xl:col-span-2` : PANEL}>
                {renderSection('services', 'h-64', 'Không thể tải doanh thu theo dịch vụ.', () => data.services && <DashboardServiceRevenue data={data.services} />)}
              </div>
            )}
          </div>
        </article>
      </div>

      <article aria-labelledby="appointment-group-title" className="card flex flex-col gap-6 p-5 md:p-6">
        <h2 id="appointment-group-title" className="text-lg font-medium text-ink">Lịch hẹn</h2>
        <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-2">
          <div className={PANEL}>
            {renderSection('trend', 'h-80', 'Không thể tải kết quả lịch hẹn.', () => data.trend && <DashboardOutcomeChart trend={data.trend} />)}
          </div>
          <div className={PANEL}>
            {renderSection('peak', 'h-80', 'Không thể tải giờ cao điểm.', () => data.peak && <DashboardPeakHours data={data.peak} />)}
          </div>
        </div>
        <div className={PANEL}>
          {renderSection('capacity', 'h-64', 'Không thể tải mức lấp đầy lịch sắp tới.', () => data.capacity && <DashboardCapacity data={data.capacity} />)}
        </div>
      </article>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {renderSection('treatment', 'h-80', 'Không thể tải điều trị dài hạn.', () => data.treatment && <DashboardTreatment data={data.treatment} />)}
        {renderSection('doctors', 'h-80', 'Không thể tải danh sách bác sĩ.', () => data.doctors && <DashboardDoctors data={data.doctors} />)}
      </div>

      {renderSection('quality', 'h-64', 'Không thể tải chất lượng và thanh toán.', () => data.quality && <DashboardQuality data={data.quality} periodLabel={range.label} />)}

      {renderSection('actions', 'h-48', 'Không thể tải việc cần xử lý.', () => data.actions && (
        <DashboardActionItems items={data.actions[0]} invoices={data.actions[1]} overdueHours={operations?.[1].overdueThresholdHours ?? 2} />
      ))}
    </div>
  )
}
