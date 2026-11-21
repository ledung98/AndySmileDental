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

export interface DoctorTodayStats { totalBookingsToday: number; completedBookingsToday: number; waitingBookingsToday: number; completedSessionsThisMonth: number; completedSessionsLastMonth: number; contributedRevenueThisMonth: number; contributedRevenueLastMonth: number }
export interface DoctorTreatmentSummary { activeTreatmentPlans: number; followUpsDueWithinSevenDays: number }
export interface DoctorTodayPatient { bookingId: string; patientId: string; patientCode: string; patientName: string; startTime: string; serviceName: string; roomName: string; bookingType: number; bookingStatus: number }
export interface DoctorTodayPatients { patients: DoctorTodayPatient[] }
export interface DoctorWeeklyStat { startDate: string; endDate: string; done: number; cancelledOrNoShow: number }
export interface DoctorWeeklyStats { weeks: number; data: DoctorWeeklyStat[] }
export interface DoctorServiceDistribution { distributions: BookingTypeCount[] }
export interface DoctorUpcomingSession { treatmentPlanId: string; patientName: string; planType: number; sessionOrder: number; totalSessions: number; scheduledDate: string; startTime: string }
export interface DoctorUpcomingSessions { sessions: DoctorUpcomingSession[] }

export interface ReceptionistCheckinQueue { waitingCheckIn: number; inProgress: number; walkInsToday: number; averageWalkInsPerDayThisWeek: number }
export interface ReceptionistCashierSummary { pendingInvoices: number; pendingAmount: number }
export interface ReceptionistTimelineBooking { bookingId: string; bookingCode: string; patientName: string; doctorName: string; serviceName: string; bookingStatus: number; overdue: boolean }
export interface ReceptionistTimelineSlot { startTime: string; endTime: string; bookingCount: number; bookings: ReceptionistTimelineBooking[] }
export interface ReceptionistUrgentAction { type: "OVERDUE_CHECKIN" | "OVERDUE_INVOICE" | "WAITING_PAYMENT"; targetId: string; description: string; appointmentTime: string }
export interface ReceptionistTodayTimeline { slots: ReceptionistTimelineSlot[]; urgentActions: ReceptionistUrgentAction[] }
export interface ReceptionistWeeklyTrendDay { date: string; done: number; noShow: number }
export interface ReceptionistWeeklyTrend { data: ReceptionistWeeklyTrendDay[] }
export interface ReceptionistPeakHoursDay { date: string; morning: number; afternoon: number; evening: number }
export interface ReceptionistPeakHours { data: ReceptionistPeakHoursDay[] }
export interface ReceptionistPendingInvoice { invoiceId: string; bookingId: string; bookingCode: string; patientName: string; doctorName: string; serviceSummary: string; finalAmount: number; pendingSince: string; collectionFlow: "POST_EXAM" | "PRE_PROCEDURE" | "SCHEDULE_ONLY" | null; bookingStatus: number; clinicalCompletedAt: string | null }
export interface ReceptionistPendingInvoices { invoices: ReceptionistPendingInvoice[] }

export interface PatientNextBooking {
  bookingId: string
  bookingCode: string
  patientName: string
  doctorName: string
  doctorAvatarUrl: string | null
  serviceName: string
  workDate: string
  startTime: string
  endTime: string
  roomName: string | null
  bookingStatus: number
  cancellable: boolean
}
export interface PatientNextBookingSummary { nextBooking: PatientNextBooking | null; completedVisits: number; activeTreatmentPlans: number; daysUntilNextBooking: number | null }
export interface PatientActivePlan { treatmentPlanId: string; patientName: string; planTitle: string; planType: number; doctorName: string; completedSessions: number; totalSessions: number; amountPaid: number; totalAmount: number; nextBookingDate: string | null }
export interface PatientActivePlans { plans: PatientActivePlan[] }
export interface PatientRecentHistoryItem { bookingId: string; bookingCode: string; patientName: string; workDate: string; startTime: string; doctorName: string; serviceName: string; bookingStatus: number }
export interface PatientRecentHistory { bookings: PatientRecentHistoryItem[] }
