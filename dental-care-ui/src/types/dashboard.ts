export interface AdminTodaySummary { totalAppointmentsToday: number; checkedInAppointmentsToday: number }
export interface AdminRevenueSummary { paidRevenueThisMonth: number; paidRevenueLastMonth: number }
export interface AdminPatientSummary { newPatientsThisMonth: number; newPatientsLastMonth: number }
export interface AdminCompletionRate { completedAppointmentsThisMonth: number; eligibleAppointmentsThisMonth: number; noShowAppointmentsThisMonth: number; completionRate: number }
export interface MonthlyRevenue { month: number; revenue: number }
export interface AdminRevenueByMonth { year: number; months: MonthlyRevenue[] }
export interface DailyBookingTrend { date: string; done: number; cancelledOrNoShow: number; other: number }
export interface AdminBookingTrend { days: number; trends: DailyBookingTrend[] }
export interface TopService { serviceName: string; departmentName: string; bookingCount: number }
export interface BookingTypeCount { type: string; count: number }
export interface TopDoctor { staffId: string; fullName: string; avatarUrl: string | null; completedSessions: number; contributedRevenue: number; averageRating: number | null }
export interface PendingInvoice { invoiceId: string; patientName: string; doctorName: string; finalAmount: number; pendingSince: string }
export interface DashboardActivity { type: string; description: string; occurredAt: string }
export interface AdminTopServices { month: number; year: number; services: TopService[] }
export interface AdminBookingTypeDistribution { distributions: BookingTypeCount[] }
export interface AdminTopDoctors { month: number; year: number; doctors: TopDoctor[] }
export interface AdminPendingInvoices { invoices: PendingInvoice[] }
export interface AdminRecentActivity { activities: DashboardActivity[] }
