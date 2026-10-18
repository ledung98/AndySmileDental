import axiosInstance from './axios'
import type { DashboardResponse } from '../types/dashboard'

interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
}

// Lấy toàn bộ dữ liệu dashboard admin
export const getDashboard = async (): Promise<DashboardResponse> => {
  const res = await axiosInstance.get<ApiResponse<DashboardResponse>>('/admin/dashboard')
  return res.data.data
}

