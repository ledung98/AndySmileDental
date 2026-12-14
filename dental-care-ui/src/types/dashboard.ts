export interface AdminTodaySummary { totalAppointmentsToday: number; checkedInAppointmentsToday: number }
export interface AdminRevenueSummary { paidRevenueThisMonth: number; paidRevenueLastMonth: number }
export interface AdminPatientSummary { newPatientsThisMonth: number; newPatientsLastMonth: number }
export interface AdminCompletionRate { completedAppointmentsThisMonth: number; eligibleAppointmentsThisMonth: number; noShowAppointmentsThisMonth: number; completionRate: number }
export interface MonthlyRevenue { month: number; revenue: number }
export interface AdminRevenueByMonth { year: number; months: MonthlyRevenue[] }
export interface DailyBookingTrend { date: string; done: number; cancelledOrNoShow: number; cancelled?: number; noShow?: number; other: number }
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

// Dashboard Admin v2: vận hành hôm nay, hoá đơn chờ thu, giờ cao điểm, doanh thu dịch vụ, điều trị dài hạn, việc cần xử lý
// avgWaitMinutes và avgExamMinutes là null khi hôm nay chưa có ca nào đủ mốc thời gian
export interface AdminOperationsToday { totalAppointments: number; arrived: number; inProgress: number; waitingPayment: number; noShow: number; cancelled: number; roomsInUse: string[]; activeRooms: number; avgWaitMinutes: number | null; avgExamMinutes: number | null; longWaitCount: number; longWaitThresholdMinutes: number }
// Năng suất từng bác sĩ trong kỳ, không có doanh thu. avgExamMinutes và averageRating là null khi chưa có dữ liệu
export interface DoctorProductivity { staffId: string; fullName: string; avatarUrl: string | null; completed: number; lost: number; lostRate: number; avgExamMinutes: number | null; averageRating: number | null; ratingCount: number }
export interface AdminDoctorProductivity { doctors: DoctorProductivity[] }
// Chất lượng và thanh toán của kỳ. method: 0 OFFLINE, 1 VNPAY. averageRating là null khi kỳ chưa có đánh giá
export interface PaymentMethodShare { method: number; invoiceCount: number; amount: number }
export interface AdminQualitySummary { finishedBookings: number; incompleteRecords: number; totalRatings: number; averageRating: number | null; lowRatings: number; lowRatingMaxScore: number; paymentMethods: PaymentMethodShare[] }
// Mức lấp đầy lịch các ngày sắp tới, capacity bằng 0 là ngày chưa có bác sĩ nào mở lịch
export interface ForwardCapacityDay { date: string; booked: number; capacity: number; fillRate: number }
export interface AdminForwardCapacity { days: ForwardCapacityDay[] }
export interface AdminPendingSummary { pendingCount: number; pendingAmount: number; overdueCount: number; overdueThresholdHours: number }
export interface PeakHourCell { dayOfWeek: number; hour: number; total: number; average: number }
export interface AdminPeakHours { weeks: number; startDate: string; endDate: string; cells: PeakHourCell[] }
export interface ServiceRevenue { serviceName: string; revenue: number; bookingCount: number }
export interface AdminServiceRevenue { month: number; year: number; services: ServiceRevenue[] }
export interface UpcomingTreatmentSession { treatmentPlanId: string; patientCode: string; planType: number | null; planTitle: string | null; completedSessions: number | null; totalSessions: number | null; plannedDate: string; overdue: boolean; totalAmount: number; amountPaid: number }
// outstandingAmount là tổng tiền còn lại của các kế hoạch đang điều trị, gồm cả các đợt chưa đến hạn
export interface AdminTreatmentSummary { activeBraces: number; activeImplant: number; activeOther: number; dueNext7Days: number; overdue: number; outstandingPlans: number; outstandingAmount: number; sessions: UpcomingTreatmentSession[] }
// Tổng quan theo kỳ: bốn chỉ số kỳ này và kỳ trước, phần trăm thay đổi (null khi kỳ trước bằng 0), xu hướng theo ngày
export interface OverviewPeriod { revenue: number; completedVisits: number; finalizedBookings: number; completionRate: number; lostRate: number; newPatients: number }
export interface OverviewChange { revenue: number | null; completedVisits: number | null; completionRate: number | null; lostRate: number | null; newPatients: number | null }
export interface OverviewDailyPoint { date: string; revenue: number; completedVisits: number }
export interface AdminOverview { from: string; to: string; previousFrom: string; previousTo: string; current: OverviewPeriod; previous: OverviewPeriod; change: OverviewChange; trend: OverviewDailyPoint[] }
export interface AdminActionItems { pendingScheduleApprovals: number; noShowToday: number; overdueFollowUps: number; overduePendingInvoices: number }

export interface DoctorTodayStats { totalBookingsToday: number; completedBookingsToday: number; waitingBookingsToday: number; completedSessionsThisMonth: number; completedSessionsLastMonth: number; contributedRevenueThisMonth: number; contributedRevenueLastMonth: number }
export interface DoctorTreatmentSummary { activeTreatmentPlans: number; followUpsDueWithinSevenDays: number }
export interface DoctorTodayPatient {
  bookingId: string; patientId: string; patientCode: string; patientName: string; startTime: string; serviceName: string; roomName: string; bookingType: number; bookingStatus: number
  // Bổ sung cho dashboard v2: giờ kết thúc, ngày sinh, lưu ý lâm sàng và các mốc thời gian
  endTime?: string | null; dateOfBirth?: string | null; allergyNote?: string | null; medicalHistory?: string | null
  checkedInAt?: string | null; inProgressAt?: string | null; completedAt?: string | null
}
export interface DoctorDaySlot { startTime: string; endTime: string; maxSlots: number; currentSlots: number }
export interface DoctorPendingWork { type: "DRAFT_RECORD" | "DRAFT_SERVICE_ORDER" | "PAID_NOT_COMPLETED"; bookingId: string; bookingCode: string; patientName: string; occurredAt: string | null }
export interface DoctorInsights { slots: DoctorDaySlot[]; pendingWork: DoctorPendingWork[]; averageExamMinutes: number | null; averageRating: number | null; ratingCount: number; noShowRate: number }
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
// Số lịch đã đặt trên tổng số chỗ theo từng giờ trong ngày
export interface ReceptionistHourCapacity { hour: number; booked: number; capacity: number }
export interface ReceptionistHourlyCapacity { workDate: string; hours: ReceptionistHourCapacity[] }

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

// Dữ liệu bổ sung dashboard bệnh nhân v2
export interface PatientCurrentVisit { bookingId: string; bookingCode: string; patientName: string; serviceName: string; doctorName: string; roomName: string | null; startTime: string; bookingStatus: number; checkedInAt: string | null }
export interface PatientPendingPayment { bookingId: string; bookingCode: string; patientName: string; serviceName: string; workDate: string; amount: number | null }
export interface PatientUnratedVisit { bookingId: string; bookingCode: string; patientName: string; serviceName: string; doctorName: string; workDate: string }
export interface PatientLatestAdvice { bookingId: string; patientName: string; doctorName: string; serviceName: string; workDate: string; conclusion: string | null; followUpNote: string | null; reExaminationDate: string | null; reExaminationBooked: boolean }
export interface PatientProfileSchedule { patientProfileId: string; fullName: string; relationshipType: number | null; self: boolean; nextBookingId: string | null; nextWorkDate: string | null; nextStartTime: string | null; nextServiceName: string | null; nextBookingStatus: number | null; lastVisitDate: string | null }
export interface PatientDashboardInsights { currentVisits: PatientCurrentVisit[]; pendingPayments: PatientPendingPayment[]; unratedVisits: PatientUnratedVisit[]; latestAdvice: PatientLatestAdvice | null; profiles: PatientProfileSchedule[] }
