import api from './axios'
import type { ApiResponse } from '../types/common'
import type { ClinicInfo } from '../types/clinic'

// Công khai: hotline, email, địa chỉ, giờ làm, link bản đồ (Admin sửa ở trang Cấu hình hệ thống)
export const getClinicInfo = () => api.get<ApiResponse<ClinicInfo>>('/public/clinic/info')
