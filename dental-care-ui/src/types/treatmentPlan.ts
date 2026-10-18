// 0=BRACES 1=IMPLANT 2=OTHER
export type PlanType = 0 | 1 | 2

// 0=ACTIVE 1=COMPLETED 2=CANCELLED 3=PAUSED
export type PlanStatus = 0 | 1 | 2 | 3

// 0=PENDING 1=DONE 2=SKIPPED
export type SessionStatus = 0 | 1 | 2

// 0=PENDING 1=PAID 2=OVERDUE
export type PaymentScheduleStatus = 0 | 1 | 2

export interface TreatmentSessionResponse {
  treatmentSessionId: string
  treatmentPlanId: string
  bookingId: string | null
  sessionLabel: string
  sessionFee: number
  sessionOrder: number
  plannedDate: string | null // "yyyy-MM-dd"
  status: SessionStatus
  notes: string | null
  // Các field Sprint 2
  plannedDescription: string | null
  actualNotes: string | null
  nextSessionIntervalDays: number | null
  scheduledBookingId: string | null
  followUpNotes: string | null
  createdAt: string
  updatedAt: string
}

export interface PaymentScheduleResponse {
  paymentScheduleId: string
  treatmentPlanId: string
  dueDate: string // "yyyy-MM-dd"
  amount: number
  sessionLabel: string
  status: PaymentScheduleStatus
  paidAt: string | null
  createdAt: string
  updatedAt: string
}

export interface TreatmentPlanResponse {
  treatmentPlanId: string
  bookingId: string | null
  patientProfileId: string
  patientName: string
  doctorStaffId: string
  doctorName: string
  planType: PlanType
  planTitle: string
  description: string | null
  startDate: string // "yyyy-MM-dd"
  endDate: string | null
  status: PlanStatus
  totalAmount: number
  initialDeposit: number
  monthlyPayment: number | null
  amountPaid: number
  durationMonths: number | null
  nextBookingDate: string | null
  // Các field Sprint 2
  totalSessions: number | null
  completedSessions: number | null
  notes: string | null
  isClinicallyComplete: boolean | null
  createdAt: string
  updatedAt: string
  sessions: TreatmentSessionResponse[]
  paymentSchedules: PaymentScheduleResponse[]
}

export interface CreateTreatmentPlanRequest {
  bookingId: string
  planType: PlanType
  planTitle: string
  description?: string
  startDate: string // "yyyy-MM-dd"
  endDate?: string
  totalAmount: number
  initialDeposit: number
  monthlyPayment?: number // BRACES only
  durationMonths?: number // BRACES only
  totalSessions: number
  notes?: string
}

export interface AddTreatmentSessionRequest {
  sessionLabel: string
  sessionFee: number
  plannedDate?: string
  notes?: string
}

export interface UpdateTreatmentSessionRequest {
  status: 1 | 2 // 1=DONE 2=SKIPPED
  notes?: string
}

// Bác sĩ gửi khi hoàn thành buổi khám: ghi actual_notes và chọn khoảng cách tái khám
export interface MarkSessionDoneRequest {
  actualNotes?: string
  nextSessionIntervalDays?: number | null
}

// Bác sĩ hẹn kiểm tra định kỳ sau khi plan hoàn thành lâm sàng
export interface ScheduleFollowUpRequest {
  followUpIntervalMonths: 1 | 3 | 6 | 12 | number
  followUpNotes?: string
}
