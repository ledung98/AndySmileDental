// Types cho Department — khớp 100% với DepartmentResponse.java BE
export interface DepartmentResponse {
  departmentId: number
  departmentName: string
  description: string | null
  imageUrl: string | null
  active: boolean          // BE dùng "active", không phải "isActive"
  createdAt: string
  updatedAt: string
}

export interface CreateDepartmentRequest {
  departmentName: string
  description?: string
  imageUrl?: string
}

export interface UpdateDepartmentRequest {
  departmentName: string
  description?: string
  imageUrl?: string
}