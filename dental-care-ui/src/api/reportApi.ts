import api from './axios'
import type { ApiResponse } from '../types/common'

// --- Kiểu dữ liệu response từ BE ---

export interface DepartmentReportStat {
  departmentName: string
  totalBookings: number
  totalDone: number
  revenueFromPaid: number
  averageRating: number
}

export interface DoctorReportStat {
  staffId: string
  fullName: string
  avatarUrl: string | null
  totalBookings: number
  totalDone: number
  totalNoShow: number
  averageRating: number
}

export interface ServiceTypeStat {
  serviceType: string
  count: number
  percentage: number
}

export interface TopServiceStat {
  serviceName: string
  departmentName: string
  count: number
}

export interface AdminReportResponse {
  totalBookings: number
  totalDone: number
  totalCancelled: number
  totalNoShow: number
  revenueFromPaid: number
  outstandingUnpaid: number
  newPatients: number
  byDepartment: DepartmentReportStat[]
  byDoctor: DoctorReportStat[]
  byServiceType: ServiceTypeStat[]
  top5ServicesByBooking: TopServiceStat[]
  top5ServicesByDone: TopServiceStat[]
}

// Lấy báo cáo theo tháng; month và year không bắt buộc, BE sẽ dùng tháng hiện tại nếu thiếu
export const getMonthlyReport = (params?: { month?: number; year?: number }) =>
  api.get<ApiResponse<AdminReportResponse>>('/admin/reports/monthly', { params })

