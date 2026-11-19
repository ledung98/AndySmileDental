import api from './axios'
import type { ApiResponse } from '../types/common'
import type { DoctorAvailabilitySignal, QueueListResponse, QueuePriorityResponse, ReceptionistQueueFilters } from '../types/queue'

// Lấy hàng chờ của lễ tân theo ngày và bác sĩ tùy chọn.
export const getReceptionistQueue = (filters: ReceptionistQueueFilters = {}) =>
  api.get<ApiResponse<QueueListResponse>>('/receptionist/queue', {
    params: {
      date: filters.date || undefined,
      doctorStaffId: filters.doctorStaffId || undefined,
    },
  })

// Lấy hàng chờ của chính bác sĩ đang đăng nhập theo ngày.
export const getDoctorQueue = (date?: string) =>
  api.get<ApiResponse<QueueListResponse>>('/doctor/queue', {
    params: { date: date || undefined },
  })

// Lấy tín hiệu số chỗ tiếp nhận hiện tại của chính bác sĩ đăng nhập.
export const getDoctorAvailabilitySignal = () =>
  api.get<ApiResponse<DoctorAvailabilitySignal | null>>('/doctor/queue/availability-signal')

// Báo hoặc cập nhật số bệnh nhân bác sĩ có thể tiếp nhận thêm.
export const updateDoctorAvailabilitySignal = (availableSlots: number) =>
  api.put<ApiResponse<DoctorAvailabilitySignal>>('/doctor/queue/availability-signal', { availableSlots })

// Thu hồi tín hiệu tiếp nhận hiện tại của chính bác sĩ.
export const clearDoctorAvailabilitySignal = () =>
  api.delete<ApiResponse<void>>('/doctor/queue/availability-signal')

// Lấy các tín hiệu bác sĩ có thể tiếp nhận thêm dành cho lễ tân và Admin.
export const getReceptionistAvailabilitySignals = () =>
  api.get<ApiResponse<DoctorAvailabilitySignal[]>>('/receptionist/queue/availability-signals')

// Hạ đúng tín hiệu mà lễ tân đã sắp xếp đủ bệnh nhân.
export const acknowledgeReceptionistAvailabilitySignal = (signalId: string) =>
  api.delete<ApiResponse<void>>(`/receptionist/queue/availability-signals/${signalId}`)

// Đưa bệnh nhân đã check-in ra khỏi hàng đợi khi họ rời phòng khám trước lượt khám.
export const cancelAfterCheckIn = (bookingId: string, reason: string, idempotencyKey: string) =>
  api.post(
    `/receptionist/bookings/${bookingId}/cancel-after-check-in`,
    { reason },
    { headers: { 'Idempotency-Key': idempotencyKey } },
  )

// Chuyển booking sang lịch bác sĩ khác với xác nhận bệnh nhân và khóa idempotency.
export const transferDoctor = (
  bookingId: string,
  targetScheduleId: string,
  patientConsent: boolean,
  reason: string,
  idempotencyKey: string,
) => api.post(
  `/receptionist/bookings/${bookingId}/transfer-doctor`,
  { targetScheduleId, patientConsent, reason },
  { headers: { 'Idempotency-Key': idempotencyKey } },
)

// Đặt hoặc gỡ ưu tiên cho QueueEntry đang chờ và gửi key riêng cho từng thao tác.
export const updateQueuePriority = (
  queueEntryId: string,
  priority: boolean,
  reason: string,
  idempotencyKey: string,
) => api.patch<ApiResponse<QueuePriorityResponse>>(
  `/receptionist/queue/${queueEntryId}/priority`,
  { priority, reason },
  { headers: { 'Idempotency-Key': idempotencyKey } },
)
