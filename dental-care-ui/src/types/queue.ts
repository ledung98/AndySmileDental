export interface QueueEntrySummary {
  queueEntryId: string
  bookingId: string
  bookingCode: string
  patientId: string
  patientCode: string
  patientName: string
  doctorId: string
  doctorName: string
  serviceName: string | null
  roomName: string | null
  queueDate: string
  queueNumber: number
  queuePosition: number
  appointmentTime: string | null
  appointmentEndTime: string | null
  checkedInAt: string | null
  enteredAt: string
  calledAt: string | null
  priority: boolean
  late: boolean
  lateMinutes: number | null
  walkIn: boolean
  eligibleForService: boolean
  bookingVersion: number | null
}

export interface QueueListResponse {
  queueDate: string
  entries: QueueEntrySummary[]
  calledPatients: QueueEntrySummary[]
  nextPatient: QueueEntrySummary | null
}

export interface ReceptionistQueueFilters {
  date?: string
  doctorStaffId?: string
}

export interface QueuePriorityResponse {
  queueEntryId: string
  queueNumber: number
  priority: boolean
  priorityReason: string | null
}

export interface DoctorAvailabilitySignal {
  signalId: string
  doctorStaffId: string
  doctorName: string
  roomName: string | null
  availableSlots: number
  updatedAt: string
  // Lễ tân đã xác nhận đang dắt bệnh nhân vào; null khi chưa xác nhận
  acknowledgedAt?: string | null
  acknowledgedByName?: string | null
}
