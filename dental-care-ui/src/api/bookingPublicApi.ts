import axiosInstance from './axios'
import type { ApiResponse, PageResponse } from '../types/common'


export interface DentalServiceItem {
  serviceId: number
  serviceName: string
  description: string | null
  imageUrl: string | null
  serviceType: number // 0=SINGLE 1=BRACES 2=IMPLANT 3=CONSULTATION
  price: number
  durationMinutes: number
  departmentId: number
  departmentName: string
}

export interface AvailableDoctorItem {
  staffId: string
  fullName: string
  degree: number | null
  avatarUrl: string | null
  departmentName: string | null
  experienceYears: number | null
  availableSlotCount: number
}

export interface AvailableSlotItem {
  doctorScheduleId: string
  doctorStaffId: string
  doctorName: string
  doctorAvatarUrl: string | null
  workDate: string
  startTime: string
  endTime?: string
  remainingSlots: number
  roomName: string | null
  serviceName: string
}

export interface BookingResult {
  bookingId: string
  bookingCode: string
  bookingType: number
  bookingTypeName: string
  bookingStatus: number
  bookingStatusName: string
  paymentStatus: number
  paymentMethod: number
  doctorScheduleId: string
  doctorStaffId: string
  doctorName: string
  serviceName: string
  workDate: string
  startTime: string
  endTime?: string
  roomName: string | null
  patientProfileId: string
  patientName: string
  note: string | null
  cancelReason: string | null
  suggestedDate: string | null  // có giá trị khi booking được tạo tự động sau markSessionDone
  bookedAt: string
  checkedInAt: string | null
  completedAt: string | null
  cancelledAt: string | null
}

export interface CreatePatientBookingPayload {
  doctorScheduleId?: string
  patientProfileId: string
  serviceId: number
  workDate?: string
  bookingType: number
  note?: string
}


// Bước 1: lấy danh sách dịch vụ active — public, không cần token
export const getPublicServices = () =>
  axiosInstance.get<ApiResponse<DentalServiceItem[]>>('/public/booking/services')

// Bước 2: lấy bác sĩ có slot theo service + ngày — public
export const getPublicDoctors = (serviceId: number, workDate: string) =>
  axiosInstance.get<ApiResponse<AvailableDoctorItem[]>>('/public/booking/doctors', {
    params: { serviceId, workDate },
  })

// Bước 3: lấy slot còn chỗ — public
export const getPublicSlots = (serviceId: number, workDate: string, doctorStaffId?: string) =>
  axiosInstance.get<ApiResponse<AvailableSlotItem[]>>('/public/booking/slots', {
    params: { serviceId, workDate, doctorStaffId },
  })

// Tóm tắt lịch còn trống theo ngày: dùng cho dải 7 ngày, lịch tháng và nút "Lịch sớm nhất"
export interface AvailabilityDay {
  workDate: string
  slotCount: number
  doctorCount: number
  earliestTime: string
}

export interface AvailabilitySummary {
  fromDate: string
  toDate: string
  earliestDate: string | null
  earliestTime: string | null
  // Ngày xa nhất đã mở lịch; sau ngày này hiển thị "Chưa mở"
  lastOpenDate: string | null
  days: AvailabilityDay[]
}

export const getPublicAvailability = (
  serviceId: number,
  fromDate: string,
  toDate: string,
  doctorStaffId?: string,
) =>
  axiosInstance.get<ApiResponse<AvailabilitySummary>>('/public/booking/availability', {
    params: { serviceId, fromDate, toDate, doctorStaffId },
  })

// Giờ khám còn chỗ của một bác sĩ trong N ngày tới (mọi dịch vụ): khối "Lịch khám 7 ngày tới" ở trang bác sĩ
export interface DoctorUpcomingSlotItem extends AvailableSlotItem {
  serviceId: number
}

export const getDoctorUpcomingSlots = (doctorStaffId: string, days = 7) =>
  axiosInstance.get<ApiResponse<DoctorUpcomingSlotItem[]>>(
    `/public/booking/doctors/${encodeURIComponent(doctorStaffId)}/upcoming-slots`,
    { params: { days } },
  )

// Bước 4: tạo booking cho bệnh nhân đã đăng nhập — cần token PATIENT
// idempotencyKey giữ nguyên khi bấm lại cùng một lựa chọn để Backend trả lại đúng lịch đã tạo, không tạo trùng
export const createPatientBooking = (data: CreatePatientBookingPayload, idempotencyKey: string) =>
  axiosInstance.post<ApiResponse<BookingResult>>('/patient/bookings', data, {
    headers: { 'Idempotency-Key': idempotencyKey },
  })

// Lấy danh sách profile của bệnh nhân đang đăng nhập — dùng ở bước 4
export const getMyProfiles = () =>
  axiosInstance.get<ApiResponse<PatientProfileResponse[]>>('/patient/profiles')

// Lịch sử booking của bệnh nhân đang đăng nhập (B52) — status=4 lọc booking đã DONE để xem lịch sử khám
export const getMyBookings = (params: { status?: number; page?: number; size?: number }) =>
  axiosInstance.get<ApiResponse<PageResponse<BookingResult>>>('/patient/bookings', { params })

export interface PatientProfileResponse {
  patientProfileId: string
  patientId: string
  patientCode: string
  fullName: string
  phoneNumber: string | null
  email: string | null
  identityNumber: string | null
  gender: number
  dateOfBirth: string
  bloodType: string | null
  allergyNote: string | null
  medicalHistory: string | null
  relationshipType: number
  self: boolean
  defaultProfile: boolean
  deleted: boolean
  streetAddress: string | null
  wardId: number | null
  wardName: string | null
  nationId: number | null
  nationName: string | null
  createdAt: string
  updatedAt: string
}
