import api from './axios'
import type { ApiResponse } from '../types/common'
import type { PageResponse } from '../types/common'
import type { BookingItem, CreateBookingRequest, CancelBookingRequest } from '../types/booking'
import type { BookingResult, AvailableSlotItem } from './bookingPublicApi'

// Payload doi lich tai kham: benh nhan chon slot moi trong khung suggested_date +/- 7 ngay
export interface RescheduleBookingPayload {
  newDoctorScheduleId: string
}

// Lay danh sach booking cho Admin
export const getAdminBookings = (params?: {
  page?: number
  size?: number
  bookingCode?: string
  patientName?: string
  status?: number
  workDate?: string
}) => api.get<ApiResponse<PageResponse<BookingItem>>>('/admin/bookings', { params })

// Admin xem danh sach booking cua 1 bac si cu the
export const getAdminBookingsByDoctor = (params: {
  staffId: string
  page?: number
  size?: number
  status?: number
  workDate?: string
}) => api.get<ApiResponse<PageResponse<BookingItem>>>('/admin/bookings', { params })

// Lay booking cua bac si theo khoang ngay
export const getAdminBookingsByDoctorRange = (params: {
  staffId: string
  fromDate?: string
  toDate?: string
  status?: number
  page?: number
  size?: number
}) => api.get<ApiResponse<PageResponse<BookingItem>>>(`/admin/bookings/doctor/${params.staffId}`, {
  params: {
    fromDate: params.fromDate,
    toDate: params.toDate,
    status: params.status,
    page: params.page,
    size: params.size,
  },
})

export const createBooking = (data: CreateBookingRequest) =>
  api.post<ApiResponse<BookingItem>>('/patient/bookings', data)

export const adminCancelBooking = (bookingId: string, data: CancelBookingRequest) =>
  api.patch<ApiResponse<void>>(`/admin/bookings/${bookingId}/cancel`, data)

export const markBookingPaid = (bookingId: string) =>
  api.patch<ApiResponse<BookingItem>>(`/admin/bookings/${bookingId}/mark-paid`)

export const patientCancelBooking = (bookingId: string, data: CancelBookingRequest) =>
  api.patch<ApiResponse<void>>(`/patient/bookings/${bookingId}/cancel`, data)

// Doi lich tai kham: chi ap dung voi booking co suggestedDate, ngay moi phai nam trong +-7 ngay
export const rescheduleBooking = (bookingId: string, data: RescheduleBookingPayload) =>
  api.patch<ApiResponse<BookingResult>>(`/patient/bookings/${bookingId}/reschedule`, data)

// Lay slot kha dung cho doi lich: BE filter theo bac si cua booking va ngay benh nhan chon
export const getRescheduleSlots = (bookingId: string, workDate: string) =>
  api.get<ApiResponse<AvailableSlotItem[]>>(`/patient/bookings/${bookingId}/reschedule-slots`, { params: { workDate } })
