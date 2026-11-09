import axiosInstance from './axios'
import type { AdminBookingTrend, AdminBookingTypeDistribution, AdminCompletionRate, AdminPatientSummary, AdminPendingInvoices, AdminRecentActivity, AdminRevenueByMonth, AdminRevenueSummary, AdminTodaySummary, AdminTopDoctors, AdminTopServices, DoctorServiceDistribution, DoctorTodayPatients, DoctorTodayStats, DoctorTreatmentSummary, DoctorUpcomingSessions, DoctorWeeklyStats, PatientActivePlans, PatientNextBookingSummary, PatientRecentHistory, ReceptionistCashierSummary, ReceptionistCheckinQueue, ReceptionistPeakHours, ReceptionistPendingInvoices, ReceptionistTodayTimeline, ReceptionistWeeklyTrend } from '../types/dashboard'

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

// Lấy các chỉ số nhẹ ở đầu trang Doctor Dashboard.
export const getDoctorStatCards = () => Promise.all([
  getData<DoctorTodayStats>('/doctor/dashboard/today-stats'),
  getData<DoctorTreatmentSummary>('/doctor/dashboard/treatment-summary'),
])

// Lấy danh sách bệnh nhân hôm nay, hàm này được gọi lại mỗi 30 giây.
export const getDoctorTodayPatients = () =>
  getData<DoctorTodayPatients>('/doctor/dashboard/today-patients')

// Lấy hai nguồn dữ liệu biểu đồ cá nhân của bác sĩ.
export const getDoctorCharts = (weeks = 4) => Promise.all([
  getData<DoctorWeeklyStats>('/doctor/dashboard/weekly-stats', { weeks }),
  getData<DoctorServiceDistribution>('/doctor/dashboard/service-distribution'),
])

// Lấy tối đa năm buổi tái khám trong 14 ngày tới.
export const getDoctorUpcomingSessions = (days = 14, limit = 5) =>
  getData<DoctorUpcomingSessions>('/doctor/dashboard/upcoming-sessions', { days, limit })

// Lấy các số liệu nhẹ và real-time cho hàng stat card của lễ tân.
export const getReceptionistStatCards = () => Promise.all([
  getData<ReceptionistCheckinQueue>('/receptionist/dashboard/checkin-queue'),
  getData<ReceptionistCashierSummary>('/receptionist/dashboard/cashier-summary'),
])

// Lấy timeline và danh sách công việc cần xử lý, hàm này được polling mỗi 30 giây.
export const getReceptionistTodayTimeline = () =>
  getData<ReceptionistTodayTimeline>('/receptionist/dashboard/today-timeline')

// Lấy hai nguồn dữ liệu biểu đồ sau khi nhóm vận hành đã bắt đầu tải.
export const getReceptionistCharts = () => Promise.all([
  getData<ReceptionistWeeklyTrend>('/receptionist/dashboard/weekly-trend'),
  getData<ReceptionistPeakHours>('/receptionist/dashboard/peak-hours'),
])

// Lấy tối đa năm hóa đơn chờ thu ở cuối dashboard.
export const getReceptionistPendingInvoices = (limit = 5) =>
  getData<ReceptionistPendingInvoices>('/receptionist/dashboard/pending-invoices', { limit })

// Lấy lịch hẹn tiếp theo cùng ba chỉ số tóm tắt của bệnh nhân.
export const getPatientDashboardSummary = () =>
  getData<PatientNextBookingSummary>('/patient/dashboard/next-booking')

// Lấy các kế hoạch điều trị đang hoạt động để hiển thị tiến độ.
export const getPatientActivePlans = () =>
  getData<PatientActivePlans>('/patient/dashboard/active-plans')

// Lấy các lần khám đã hoàn thành gần nhất trên dashboard.
export const getPatientRecentHistory = (limit = 3) =>
  getData<PatientRecentHistory>('/patient/dashboard/recent-history', { limit })
