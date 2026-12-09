import api from './axios'
import type { ApiResponse } from '../types/common'
import type { LandingTheme, UpdateLandingThemeRequest } from '../types/landingTheme'

// Công khai, chỉ đọc: trang chủ lấy theme đang bật
export const getLandingTheme = () => api.get<ApiResponse<LandingTheme>>('/public/landing-theme')

// Admin: xem theme hiện hành để điền form
export const getAdminLandingTheme = () => api.get<ApiResponse<LandingTheme>>('/admin/landing-theme')

// Admin: lưu theme mới, khách thấy ở lần tải trang kế tiếp
export const updateLandingTheme = (data: UpdateLandingThemeRequest) =>
  api.put<ApiResponse<LandingTheme>>('/admin/landing-theme', data)
