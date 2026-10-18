// Trạng thái slot lịch bác sĩ (map với DB: 0=AVAILABLE 1=FULL 2=LOCKED 3=CANCELLED)
export const ScheduleStatus = {
  AVAILABLE: 0,
  FULL: 1,
  LOCKED: 2,
  CANCELLED: 3,
} as const;
export type ScheduleStatus = typeof ScheduleStatus[keyof typeof ScheduleStatus];

// Trạng thái phê duyệt lịch (map với DB: 0=SELF 1=PENDING_CONFIRM 2=CONFIRMED 3=REJECTED)
export const ConfirmStatus = {
  SELF: 0,
  PENDING_CONFIRM: 1,
  CONFIRMED: 2,
  REJECTED: 3,
} as const;
export type ConfirmStatus = typeof ConfirmStatus[keyof typeof ConfirmStatus];

// Shape trả về từ DoctorScheduleResponse (Java → JSON)
// LocalDate → "YYYY-MM-DD", LocalTime → "HH:mm:ss", LocalDateTime → "YYYY-MM-DDTHH:mm:ss"
export interface DoctorScheduleResponse {
  doctorScheduleId: string;
  doctorStaffId: string;
  doctorFullName: string;
  departmentId: number | null;
  departmentName: string | null;
  serviceId: number;
  serviceName: string;
  roomId: number | null;
  roomName: string | null;
  workDate: string;       // "YYYY-MM-DD"
  startTime: string;      // "HH:mm:ss"
  endTime: string;        // "HH:mm:ss"
  maxSlots: number;
  currentSlots: number;
  status: ScheduleStatus;
  confirmStatus: ConfirmStatus;
  rejectReason: string | null;
  active: boolean;
  serviceType: number | null;
  createdAt: string | null;
  updatedAt: string | null;
}

// Request từ chối lịch, bắt buộc có lý do
export interface RejectScheduleRequest {
  rejectReason: string;
}

export interface CreateDoctorScheduleRequest {
  serviceId: number;
  roomId?: number | null;
  workDate: string;
  startTime: string;
  endTime: string;
  maxSlots: number;
}

export interface UpdateDoctorScheduleRequest {
  serviceId?: number;
  roomId?: number | null;
  workDate?: string;
  startTime?: string;
  endTime?: string;
  maxSlots?: number;
}