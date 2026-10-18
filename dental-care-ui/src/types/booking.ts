export interface BookingItem {
  bookingId: string
  bookingCode: string
  patientProfileId: string
  patientId: string
  patientName: string
  patientPhone: string
  doctorName: string
  serviceName: string
  workDate: string         // "2026-06-16"
  startTime: string        // "08:00:00"
  endTime: string          // "08:00:00"
  bookingType: number      // 0=CONSULTATION 1=FIRST_TREATMENT 2=FOLLOW_UP
  bookingTypeLabel: string
  bookingStatus: number    // 0=PENDING 1=CONFIRMED 2=CHECKED_IN 3=IN_PROGRESS 4=DONE 5=CANCELLED 6=NO_SHOW 7=WAITING_PAYMENT
  bookingStatusLabel: string
  paymentStatus: number    // 0=UNPAID 1=PAID
  paymentStatusLabel: string
  note: string | null
  cancelReason: string | null
  cancelledByName: string | null
  bookedAt: string
  checkedInAt: string | null
  inProgressAt: string | null
  completedAt: string | null
  cancelledAt: string | null
  createdAt: string
}

export interface CreateBookingRequest {
  doctorScheduleId: string | null
  patientProfileId: string
  bookingType: number
  note?: string
  paymentMethod?: number
}

export interface CancelBookingRequest {
  cancelReason: string
}

export interface BookingDetailResponse {
  // Booking core
  bookingId: string
  bookingCode: string
  bookingStatus: number // 0=PENDING 1=CONFIRMED 2=CHECKED_IN 3=IN_PROGRESS 4=DONE 5=CANCELLED 6=NO_SHOW
  bookingType: number   // 0=CONSULTATION 1=FIRST_TREATMENT 2=FOLLOW_UP
  paymentStatus: number // 0=UNPAID 1=PAID
  paymentMethod: number // 0=OFFLINE 1=VNPAY
  note: string | null
  cancelReason: string | null

  // Timestamps
  bookedAt: string
  checkedInAt: string | null
  inProgressAt: string | null
  completedAt: string | null
  cancelledAt: string | null

  // Lịch khám (DoctorSchedule)
  doctorScheduleId: string
  scheduledDate: string // "yyyy-MM-dd"
  startTime: string     // "HH:mm:ss"
  endTime: string       // "HH:mm:ss"

  // Dịch vụ & phòng
  serviceName: string
  roomName: string

  // Bác sĩ
  doctorId: string
  doctorName: string

  // Bệnh nhân
  patientProfileId: string
  patientId: string
  patientCode: string
  patientName: string
  patientPhone: string

  // Thông tin y tế nhạy cảm (chỉ hiển thị khi IN_PROGRESS trở lên)
  allergyNote: string | null
  medicalHistory: string | null
}

