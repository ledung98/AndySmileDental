import api from './axios'
import type { ApiResponse } from '../types/common'
import type { PageResponse } from '../types/common'
import type { DepartmentResponse, CreateDepartmentRequest, UpdateDepartmentRequest } from '../types/department'

// Lấy danh sách khoa — param "name" (không phải "keyword"), "isActive"
export const getDepartments = (params?: {
  page?: number
  size?: number
  name?: string        // BE nhận "name", không phải "keyword"
  isActive?: boolean
}) => api.get<ApiResponse<PageResponse<DepartmentResponse>>>('/admin/departments', { params })

// Lấy department active cho dropdown — gọi getAll với isActive=true, size lớn
export const getActiveDepartments = () =>
  api.get<ApiResponse<PageResponse<DepartmentResponse>>>('/admin/departments', {
    params: { isActive: true, size: 100, page: 0 }
  })

// Tạo khoa mới
export const createDepartment = (data: CreateDepartmentRequest) =>
  api.post<ApiResponse<DepartmentResponse>>('/admin/departments', data)

// Cập nhật khoa
export const updateDepartment = (id: number, data: UpdateDepartmentRequest) =>
  api.put<ApiResponse<DepartmentResponse>>(`/admin/departments/${id}`, data)

// Xoá mềm khoa
export const deleteDepartment = (id: number) =>
  api.delete<ApiResponse<void>>(`/admin/departments/${id}`)

// Bật/tắt trạng thái active khoa
export const toggleDepartmentActive = (id: number) =>
  api.patch<ApiResponse<DepartmentResponse>>(`/admin/departments/${id}/toggle-active`)

// Chỉ định trưởng khoa
export const setHeadOfDepartment = (departmentId: number, staffId: string) =>
  api.patch<ApiResponse<void>>(`/admin/departments/${departmentId}/head/${staffId}`)

// Xoá trưởng khoa
export const removeHeadOfDepartment = (departmentId: number) =>
  api.delete<ApiResponse<void>>(`/admin/departments/${departmentId}/head`)

