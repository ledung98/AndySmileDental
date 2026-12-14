import axiosInstance from './axios'
import type { AdminDoctorProductivity, AdminForwardCapacity,AdminQualitySummary,AdminOverview,PatientDashboardInsights, DoctorInsights, ReceptionistHourlyCapacity, AdminActionItems, AdminOperationsToday, AdminPeakHours, AdminPendingSummary, AdminServiceRevenue, AdminTreatmentSummary, AdminBookingTrend, AdminBookingTypeDistribution, AdminCompletionRate, AdminPatientSummary, AdminPendingInvoices, AdminRecentActivity, AdminRevenueByMonth, AdminRevenueSummary, AdminTodaySummary, AdminTopDoctors, AdminTopServices, DoctorServiceDistribution, DoctorTodayPatients, DoctorTodayStats, DoctorTreatmentSummary, DoctorUpcomingSessions, DoctorWeeklyStats, PatientActivePlans, PatientNextBookingSummary, PatientRecentHistory, ReceptionistCashierSummary, ReceptionistCheckinQueue, ReceptionistPeakHours, ReceptionistPendingInvoices, ReceptionistTodayTimeline, ReceptionistWeeklyTrend } from '../types/dashboard'

interface ApiResponse<T> { success: boolean; message: string; data: T }

const getData = async <T>(url: string, params?: Record<string, string | number>): Promise<T> => {
  const response = await axiosInstance.get<ApiResponse<T>>(url, { params })
  return response.data.data
}

// Lấy dải "Vận hành hôm nay" và tổng hoá đơn chờ thu của dashboard Admin v2.
export const getAdminOperations = () => Promise.all([
  getData<AdminOperationsToday>('/admin/dashboard/operations-today'),
  getData<AdminPendingSummary>('/admin/dashboard/pending-summary'),
])

// Lấy heatmap giờ cao điểm theo số tuần gần nhất.
export const getAdminPeakHours = (weeks = 4) =>
  getData<AdminPeakHours>('/admin/dashboard/peak-hours', { weeks })

// Lấy năng suất từng bác sĩ trong khoảng ngày: số ca, thời gian khám, tỉ lệ vắng và hủy, đánh giá.
export const getAdminDoctorProductivity = (from: string, to: string) =>
  getData<AdminDoctorProductivity>('/admin/dashboard/doctor-productivity', { from, to })

// Lấy hồ sơ chưa hoàn tất, đánh giá thấp và cơ cấu phương thức thanh toán trong khoảng ngày.
export const getAdminQualitySummary = (from: string, to: string) =>
  getData<AdminQualitySummary>('/admin/dashboard/quality-summary', { from, to })

// Lấy mức lấp đầy lịch của các ngày sắp tới, bắt đầu từ ngày mai.
export const getAdminForwardCapacity = (days = 7) =>
  getData<AdminForwardCapacity>('/admin/dashboard/forward-capacity', { days })

// Lấy doanh thu đã thu theo dịch vụ trong tháng hiện tại.
export const getAdminServiceRevenue = (limit = 6) =>
  getData<AdminServiceRevenue>('/admin/dashboard/service-revenue', { limit })

// Lấy tổng quan điều trị dài hạn và các buổi tái khám gần nhất.
export const getAdminTreatmentSummary = (limit = 3) =>
  getData<AdminTreatmentSummary>('/admin/dashboard/treatment-summary', { limit })

// Lấy doanh thu 12 tháng của một năm.
export const getAdminRevenueByMonth = (year: number) =>
  getData<AdminRevenueByMonth>('/admin/dashboard/revenue-by-month', { year })

// Lấy kết quả lịch hẹn theo ngày trong số ngày gần nhất.
export const getAdminBookingTrend = (days: number) =>
  getData<AdminBookingTrend>('/admin/dashboard/booking-trend', { days })

// Lấy kết quả lịch hẹn theo ngày trong khoảng from/to của bộ lọc thời gian.
export const getAdminBookingTrendInRange = (from: string, to: string) =>
  getData<AdminBookingTrend>('/admin/dashboard/booking-trend', { from, to })

// Lấy số bệnh nhân mới tháng này và tháng trước cho thẻ chỉ số.
export const getAdminPatientSummary = () =>
  getData<AdminPatientSummary>('/admin/dashboard/patient-summary')

// Lấy tổng quan bốn chỉ số của kỳ [from, to] so với kỳ trước cùng số ngày, kèm xu hướng theo ngày.
export const getAdminOverview = (from: string, to: string) =>
  getData<AdminOverview>('/admin/dashboard/overview', { from, to })

// Lấy bác sĩ đóng góp doanh thu nhiều nhất trong khoảng ngày, mặc định là tháng hiện tại.
export const getAdminTopDoctors = (limit = 5, range?: { from: string; to: string }) =>
  getData<AdminTopDoctors>('/admin/dashboard/top-doctors', range ? { from: range.from, to: range.to, limit } : { month: 'current', limit })

// Lấy danh sách hoá đơn PENDING gần nhất.
export const getAdminPendingInvoices = (limit = 10) =>
  getData<AdminPendingInvoices>('/admin/dashboard/pending-invoices', { limit })

// Lấy các đầu việc Admin cần xử lý ngay.
export const getAdminActionItems = () =>
  getData<AdminActionItems>('/admin/dashboard/action-items')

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

// Lấy khung giờ hôm nay, việc còn dở và chỉ số cá nhân trong tháng của bác sĩ.
export const getDoctorInsights = () =>
  getData<DoctorInsights>('/doctor/dashboard/insights')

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

// Lấy số lịch đã đặt trên tổng số chỗ theo từng giờ hôm nay.
export const getReceptionistHourlyCapacity = () =>
  getData<ReceptionistHourlyCapacity>('/receptionist/dashboard/hourly-capacity')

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

// Lấy việc cần làm, lời dặn bác sĩ và lịch theo từng hồ sơ cho dashboard bệnh nhân v2.
export const getPatientDashboardInsights = () =>
  getData<PatientDashboardInsights>('/patient/dashboard/insights')

// Gửi đánh giá bác sĩ cho một lần khám đã hoàn thành.
export const createPatientRating = (data: { bookingId: string; ratingScore: number; comment?: string }) =>
  axiosInstance.post<ApiResponse<unknown>>('/patient/ratings', data)
