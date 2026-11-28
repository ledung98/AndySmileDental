// Dashboard Admin v2: vận hành hôm nay, chỉ số tháng, xu hướng, giờ cao điểm, dịch vụ, điều trị dài hạn, bác sĩ, việc cần xử lý
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { RefreshCw } from 'lucide-react'
import {
  getAdminActionItems,
  getAdminBookingTrend,
  getAdminOperations,
  getAdminPeakHours,
  getAdminPendingInvoices,
  getAdminRevenueByMonth,
  getAdminServiceRevenue,
  getAdminStatCards,
  getAdminTopDoctors,
  getAdminTreatmentSummary,
} from '../../../api/dashboardApi'
import type {
  AdminActionItems,
  AdminBookingTrend,
  AdminOperationsToday,
  AdminPeakHours,
  AdminPendingInvoices,
  AdminPendingSummary,
  AdminRevenueByMonth,
  AdminServiceRevenue,
  AdminTopDoctors,
  AdminTreatmentSummary,
} from '../../../types/dashboard'
import DashboardActionItems from './DashboardActionItems'
import DashboardDoctors from './DashboardDoctors'
import DashboardKpiCards from './DashboardKpiCards'
import DashboardOutcomeChart from './DashboardOutcomeChart'
import DashboardPeakHours from './DashboardPeakHours'
import DashboardRevenueChart from './DashboardRevenueChart'
import DashboardServiceRevenue from './DashboardServiceRevenue'
import { ErrorWidget, WidgetSkeleton } from './DashboardSkeleton'
import DashboardTodayStrip from './DashboardTodayStrip'
import DashboardTreatment from './DashboardTreatment'
import './adminDashboard.css'

type KpiData = Awaited<ReturnType<typeof getAdminStatCards>>

interface DashboardData {
  operations: [AdminOperationsToday, AdminPendingSummary]
  kpis: KpiData
  revenue: [AdminRevenueByMonth, AdminRevenueByMonth]
  trend: AdminBookingTrend
  peak: AdminPeakHours
  services: AdminServiceRevenue
  treatment: AdminTreatmentSummary
  doctors: AdminTopDoctors
  actions: [AdminActionItems, AdminPendingInvoices]
}

type Section = keyof DashboardData
const SECTIONS: Section[] = ['operations', 'kpis', 'revenue', 'trend', 'peak', 'services', 'treatment', 'doctors', 'actions']
const TREND_OPTIONS = [7, 14, 30]

export default function AdminDashboardPage() {
  const currentYear = new Date().getFullYear()
  const [data, setData] = useState<Partial<DashboardData>>({})
  const [errors, setErrors] = useState<Section[]>([])
  const [loading, setLoading] = useState<Section[]>([])
  const [trendDays, setTrendDays] = useState(14)
  const [revenueYear, setRevenueYear] = useState(currentYear)
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null)

  // Gọi API tương ứng của từng khối, bộ lọc năm và số ngày chỉ ảnh hưởng hai biểu đồ xu hướng
  const fetchSection = useCallback(async (section: Section): Promise<DashboardData[Section]> => {
    switch (section) {
      case 'operations': return getAdminOperations()
      case 'kpis': return getAdminStatCards()
      case 'revenue': return Promise.all([getAdminRevenueByMonth(revenueYear), getAdminRevenueByMonth(revenueYear - 1)])
      case 'trend': return getAdminBookingTrend(trendDays)
      case 'peak': return getAdminPeakHours(4)
      case 'services': return getAdminServiceRevenue(6)
      case 'treatment': return getAdminTreatmentSummary(3)
      case 'doctors': return getAdminTopDoctors(5)
      case 'actions': return Promise.all([getAdminActionItems(), getAdminPendingInvoices(10)])
    }
  }, [revenueYear, trendDays])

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
  const trendReadyRef = useRef(false)
  useEffect(() => {
    if (!trendReadyRef.current) { trendReadyRef.current = true; return }
    void loadSection('trend')
  }, [trendDays]) // eslint-disable-line react-hooks/exhaustive-deps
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
  const kpis = data.kpis

  return (
    <div className="adm-dash space-y-6 animate-fadeIn">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--ad-accent-soft)] text-[var(--ad-accent)]">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7.5 3.5c-2.2 0-3.8 1.7-3.8 4.2 0 2.4.8 4.3 1.4 6.6.5 2 .8 5.9 2.4 6.2 1.3.2 1.6-2.6 2.1-4.4.3-1.1.9-1.9 2.4-1.9s2.1.8 2.4 1.9c.5 1.8.8 4.6 2.1 4.4 1.6-.3 1.9-4.2 2.4-6.2.6-2.3 1.4-4.2 1.4-6.6 0-2.5-1.6-4.2-3.8-4.2-1.7 0-2.6 1-4.5 1s-2.8-1-4.5-1z" /></svg>
          </span>
          <div>
            <p className="text-[13px] font-medium text-neutral-500" aria-live="polite">
              {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
              {lastUpdatedAt && ` · cập nhật ${lastUpdatedAt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`}
            </p>
            <h1 className="mt-0.5 text-2xl font-medium tracking-tight text-neutral-900">Tổng quan phòng khám</h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Số ngày của biểu đồ kết quả lịch hẹn" className="flex gap-1 rounded-xl border border-neutral-200 bg-surface-raised p-1">
            {TREND_OPTIONS.map(days => (
              <button
                key={days}
                type="button"
                aria-pressed={trendDays === days}
                onClick={() => setTrendDays(days)}
                className={`min-h-9 rounded-lg px-3 text-sm font-medium transition-colors ${trendDays === days ? 'bg-[var(--ad-accent-soft)] text-[var(--ad-accent)]' : 'text-neutral-600 hover:text-neutral-900'}`}
              >
                {days} ngày
              </button>
            ))}
          </div>
          <label className="flex items-center">
            <span className="sr-only">Năm của biểu đồ doanh thu</span>
            <select value={revenueYear} onChange={event => setRevenueYear(Number(event.target.value))} className="form-input min-h-11 w-auto py-2">
              {[currentYear, currentYear - 1, currentYear - 2].map(year => <option key={year} value={year}>Doanh thu {year}</option>)}
            </select>
          </label>
          <button type="button" onClick={refreshAll} className="btn btn-secondary min-h-11">
            <RefreshCw size={16} className={isLoading ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden="true" />
            {isLoading ? 'Đang cập nhật' : 'Làm mới'}
          </button>
        </div>
      </header>

      {renderSection('operations', 'h-40', 'Không thể tải tình hình vận hành hôm nay.', () => operations && <DashboardTodayStrip operations={operations[0]} pending={operations[1]} />)}

      {errors.includes('kpis')
        ? <ErrorWidget message="Không thể tải chỉ số tháng." onRetry={() => void loadSection('kpis')} />
        : kpis && (operations || errors.includes('operations'))
          ? <DashboardKpiCards revenue={kpis[1]} patients={kpis[2]} completion={kpis[3]} pending={operations?.[1] ?? null} />
          : <div className="grid grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-4">{Array.from({ length: 4 }, (_, index) => <WidgetSkeleton key={index} height="h-36" />)}</div>}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {renderSection('revenue', 'h-80', 'Không thể tải biểu đồ doanh thu.', () => data.revenue && <DashboardRevenueChart current={data.revenue[0]} previous={data.revenue[1]} />)}
        {renderSection('trend', 'h-80', 'Không thể tải kết quả lịch hẹn.', () => data.trend && <DashboardOutcomeChart trend={data.trend} />)}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        {renderSection('peak', 'h-80', 'Không thể tải giờ cao điểm.', () => data.peak && <DashboardPeakHours data={data.peak} />)}
        {renderSection('services', 'h-80', 'Không thể tải doanh thu theo dịch vụ.', () => data.services && <DashboardServiceRevenue data={data.services} />)}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {renderSection('treatment', 'h-80', 'Không thể tải điều trị dài hạn.', () => data.treatment && <DashboardTreatment data={data.treatment} />)}
        {renderSection('doctors', 'h-80', 'Không thể tải danh sách bác sĩ.', () => data.doctors && <DashboardDoctors data={data.doctors} />)}
        {renderSection('actions', 'h-80', 'Không thể tải việc cần xử lý.', () => data.actions && (
          <DashboardActionItems items={data.actions[0]} invoices={data.actions[1]} overdueHours={operations?.[1].overdueThresholdHours ?? 2} />
        ))}
      </div>
    </div>
  )
}
