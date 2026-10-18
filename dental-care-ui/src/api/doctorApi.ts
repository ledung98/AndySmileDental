import api from './axios'
import type { ApiResponse } from '../types/common'
import type { PageResponse } from '../types/common'
import type {
  BookingTaskResponse,
  DoctorScheduleResponse,
  StaffResponse,
  UpdateDoctorProfileRequest,
  CreateDoctorScheduleRequest,
  UpdateDoctorScheduleRequest,
} from '../types/doctor'
import type { BookingDetailResponse } from '../types/booking'

// GET /api/doctor/bookings/tasks
// Params: date (yyyy-MM-dd), status (0-6), keyword, page, size
// Mặc định date = hôm nay nếu không truyền

export const getDoctorTaskList = (params?: {
  date?: string       // "yyyy-MM-dd" — bỏ trống = hôm nay
  status?: number     // bookingStatus 0-6
  keyword?: string    // tên bệnh nhân hoặc booking_code
  page?: number
  size?: number
}) => api.get<ApiResponse<PageResponse<BookingTaskResponse>>>(
  '/doctor/bookings/tasks',
  { params }
)

// GET /api/doctor/bookings/{bookingId}
// Xem chi tiết booking, bao gồm allergyNote và medicalHistory
// Bác sĩ chỉ được xem booking thuộc lịch của mình (BE kiểm tra)

export const getDoctorBookingDetail = (bookingId: string) =>
  api.get<ApiResponse<BookingDetailResponse>>(`/doctor/bookings/${bookingId}`)

// PATCH /api/doctor/bookings/{bookingId}/accept
// Tiếp nhận bệnh nhân: CONFIRMED | CHECKED_IN → IN_PROGRESS

export const acceptBooking = (bookingId: string) =>
  api.patch<ApiResponse<BookingDetailResponse>>(`/doctor/bookings/${bookingId}/accept`)

// PATCH /api/doctor/bookings/{bookingId}/complete?force=false
// Hoàn thành khám: IN_PROGRESS → DONE
// BE trả HTTP 409 nếu chưa có MedicalRecord và force=false
// FE nhận 409 → hiện dialog xác nhận → gọi lại với force=true

export const completeBooking = (bookingId: string, force = false) =>
  api.patch<ApiResponse<Record<string, unknown>>>(
    `/doctor/bookings/${bookingId}/complete`,
    null,
    { params: { force } }
  )

// GET /api/doctor/schedules/my?year=2026&month=6
// Bác sĩ xem lịch của mình theo tháng — trả List, không phải Page

export const getMyScheduleByMonth = (year: number, month: number) =>
  api.get<ApiResponse<DoctorScheduleResponse[]>>('/doctor/schedules/my', {
    params: { year, month },
  })

// POST /api/doctor/schedules
// Tạo slot lịch mới — confirm_status sẽ là PENDING_CONFIRM, chờ Admin duyệt

export const createDoctorSchedule = (data: CreateDoctorScheduleRequest) =>
  api.post<ApiResponse<DoctorScheduleResponse>>('/doctor/schedules', data)

// PUT /api/doctor/schedules/{scheduleId}
// Sửa slot lịch — BE kiểm tra overlap thời gian

export const updateDoctorSchedule = (scheduleId: string, data: UpdateDoctorScheduleRequest) =>
  api.put<ApiResponse<DoctorScheduleResponse>>(`/doctor/schedules/${scheduleId}`, data)

// DELETE /api/doctor/schedules/{scheduleId}
// Xoá slot lịch — BE từ chối nếu đang có booking CONFIRMED | CHECKED_IN | IN_PROGRESS

export const deleteDoctorSchedule = (scheduleId: string) =>
  api.delete<ApiResponse<void>>(`/doctor/schedules/${scheduleId}`)

// PATCH /api/doctor/schedules/{scheduleId}/lock
// Khoá slot — status chuyển LOCKED, bệnh nhân không đặt được nữa

export const lockDoctorSchedule = (scheduleId: string) =>
  api.patch<ApiResponse<DoctorScheduleResponse>>(`/doctor/schedules/${scheduleId}/lock`)

// GET /api/doctor/profile
// Lấy hồ sơ cá nhân bác sĩ đang đăng nhập — trả StaffResponse (admin package)

export const getMyDoctorProfile = () =>
  api.get<ApiResponse<StaffResponse>>('/doctor/profile')

// PATCH /api/doctor/profile
// Cập nhật hồ sơ — chỉ được sửa: avatarUrl, coverImageUrl, bio, specialization, experienceYears

export const updateMyDoctorProfile = (data: UpdateDoctorProfileRequest) =>
  api.patch<ApiResponse<StaffResponse>>('/doctor/profile', data)

// POST /api/doctor/profile/avatar
// Upload avatar từ file ảnh thật trên máy — gửi multipart/form-data, khác với updateMyDoctorProfile chỉ nhận URL dạng chuỗi

export const uploadMyDoctorAvatar = (file: File) => {
  const formData = new FormData()
  formData.append('file', file)
  return api.post<ApiResponse<StaffResponse>>('/doctor/profile/avatar', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

// POST /api/doctor/profile/cover
// Upload ảnh bìa từ file thật trên máy — lưu lên Cloudinary, cập nhật coverImageUrl

export const uploadMyDoctorCover = (file: File) => {
  const formData = new FormData()
  formData.append('file', file)
  return api.post<ApiResponse<StaffResponse>>('/doctor/profile/cover', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

// POST /api/doctor/profile/certificate-images
// Upload 1 ảnh bằng cấp mới — thêm vào cuối gallery, caption không bắt buộc

export const uploadDoctorCertificateImage = (file: File, caption?: string) => {
  const formData = new FormData()
  formData.append('file', file)
  if (caption) formData.append('caption', caption)
  return api.post<ApiResponse<StaffResponse>>('/doctor/profile/certificate-images', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

// DELETE /api/doctor/profile/certificate-images/{imageId}
// Xoá 1 ảnh bằng cấp thuộc về bác sĩ đang đăng nhập

export const deleteDoctorCertificateImage = (imageId: string) =>
  api.delete<ApiResponse<StaffResponse>>(`/doctor/profile/certificate-images/${imageId}`)

