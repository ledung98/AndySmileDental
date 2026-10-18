import api from './axios'
import type { ApiResponse } from '../types/common'
import type { SystemConfigResponse, UpdateSystemConfigRequest } from '../types/systemConfig'

// Lấy toàn bộ danh sách system config
export const getAllConfigs = () =>
  api.get<ApiResponse<SystemConfigResponse[]>>('/admin/system-configs')

// Lấy một config theo key
export const getConfigByKey = (key: string) =>
  api.get<ApiResponse<SystemConfigResponse>>(`/admin/system-configs/${key}`)

// Cập nhật config theo key — chỉ sửa value và description
export const updateConfig = (key: string, data: UpdateSystemConfigRequest) =>
  api.put<ApiResponse<SystemConfigResponse>>(`/admin/system-configs/${key}`, data)
