import axiosInstance from './axios'
import type { ApiResponse } from '../types/common'
import type { StaffResponse } from '../types/doctor'

// Landing page (B56) — các API public phục vụ trang giới thiệu, không cần token.
// "Bảng giá" tái dùng getPublicServices() đã có sẵn trong bookingPublicApi.ts, không khai báo lại ở đây.

// Danh sách bác sĩ active cho mục "Hồ sơ bác sĩ và bằng chứng y khoa" — public
export const getFeaturedDoctors = () =>
  axiosInstance.get<ApiResponse<StaffResponse[]>>('/public/clinic/doctors')

// Chi tiết 1 bác sĩ theo profileSlug — dùng cho DoctorPublicProfilePage, URL dạng /doctors/bs-nguyen-van-an
export const getDoctorBySlug = (slug: string) =>
  axiosInstance.get<ApiResponse<StaffResponse>>(`/public/clinic/doctors/${slug}`)
