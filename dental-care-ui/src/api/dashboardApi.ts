import axiosInstance from './axios'
import type { AdminBookingTrend, AdminBookingTypeDistribution, AdminCompletionRate, AdminPatientSummary, AdminPendingInvoices, AdminRecentActivity, AdminRevenueByMonth, AdminRevenueSummary, AdminTodaySummary, AdminTopDoctors, AdminTopServices } from '../types/dashboard'

interface ApiResponse<T> { success: boolean; message: string; data: T }

const getData = async <T>(url: string, params?: Record<string, string | number>): Promise<T> => {
  const response = await axiosInstance.get<ApiResponse<T>>(url, { params })
  return response.data.data
}

// Lấy bốn nhóm số liệu nhẹ cho hàng stat card của dashboard Admin.
export const getAdminStatCards = () => Promise.all([
  getData<AdminTodaySummary>('/admin/dashboard/today-summary'),
  getData<AdminRevenueSummary>('/admin/dashboard/revenue-summary'),
  getData<AdminPatientSummary>('/admin/dashboard/patient-summary'),
  getData<AdminCompletionRate>('/admin/dashboard/completion-rate'),
])

// Lấy dữ liệu hai biểu đồ xu hướng lớn theo năm và số ngày được chọn.
export const getAdminMainCharts = (year: number, days = 7) => Promise.all([
  getData<AdminRevenueByMonth>('/admin/dashboard/revenue-by-month', { year }),
  getData<AdminBookingTrend>('/admin/dashboard/booking-trend', { days }),
])

// Lấy ba widget phân tích dịch vụ, loại booking và bác sĩ nổi bật.
export const getAdminInsights = () => Promise.all([
  getData<AdminTopServices>('/admin/dashboard/top-services', { month: 'current', limit: 5 }),
  getData<AdminBookingTypeDistribution>('/admin/dashboard/booking-type-distribution'),
  getData<AdminTopDoctors>('/admin/dashboard/top-doctors', { month: 'current', limit: 5 }),
])

// Lấy invoice chờ thu và hoạt động gần đây ở cuối dashboard.
export const getAdminActivity = () => Promise.all([
  getData<AdminPendingInvoices>('/admin/dashboard/pending-invoices', { limit: 5 }),
  getData<AdminRecentActivity>('/admin/dashboard/recent-activity', { limit: 10 }),
])
