// Types map 1:1 với DashboardResponse.java (BE)

export interface DailyBookingStat {
  date: string   // định dạng yyyy-MM-dd, ví dụ "2026-06-09"
  count: number
}

export interface DepartmentStat {
  departmentName: string
  bookingCount: number
}

export interface DoctorRatingStat {
  staffId: string
  fullName: string
  avatarUrl: string | null
  averageRating: number
  totalRatings: number
}

export interface DashboardResponse {
  totalBookingsToday: number
  totalBookingsThisMonth: number
  paidBookingsThisMonth: number
  unpaidBookingsThisMonth: number
  last7Days: DailyBookingStat[]
  topDepartments: DepartmentStat[]
  topDoctors: DoctorRatingStat[]
}

