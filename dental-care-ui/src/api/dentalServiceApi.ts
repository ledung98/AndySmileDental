import api from './axios'
import type { ApiResponse } from '../types/common'
import type { PageResponse } from '../types/common'
import type { DentalServiceResponse, CreateDentalServiceRequest, UpdateDentalServiceRequest } from '../types/dentalService'

// Lấy danh sách dịch vụ — param "name" (không phải "keyword"), "departmentId", "serviceType", "isActive"
export const getDentalServices = (params?: {
  page?: number
  size?: number
  name?: string        // BE nhận "name", không phải "keyword"
  departmentId?: number
  serviceType?: number
  isActive?: boolean
}) => api.get<ApiResponse<PageResponse<DentalServiceResponse>>>('/admin/services', { params })

// Tạo dịch vụ mới
export const createDentalService = (data: CreateDentalServiceRequest) =>
  api.post<ApiResponse<DentalServiceResponse>>('/admin/services', data)

// Cập nhật dịch vụ
export const updateDentalService = (id: number, data: UpdateDentalServiceRequest) =>
  api.put<ApiResponse<DentalServiceResponse>>(`/admin/services/${id}`, data)

// Xoá mềm dịch vụ
export const deleteDentalService = (id: number) =>
  api.delete<ApiResponse<void>>(`/admin/services/${id}`)

// Bật/tắt trạng thái active dịch vụ
export const toggleDentalServiceActive = (id: number) =>
  api.patch<ApiResponse<DentalServiceResponse>>(`/admin/services/${id}/toggle-active`)
