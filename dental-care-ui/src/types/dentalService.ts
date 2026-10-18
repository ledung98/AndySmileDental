// Types cho DentalService — khớp 100% với DentalServiceResponse.java BE
export const SERVICE_TYPE_LABELS: Record<number, string> = {
  0: 'Điều trị đơn lẻ',
  1: 'Niềng răng',
  2: 'Implant',
  3: 'Tư vấn',
}

export interface DentalServiceResponse {
  serviceId: number
  departmentId: number
  departmentName: string
  serviceName: string
  description: string | null
  imageUrl: string | null
  serviceType: number      // 0=SINGLE 1=BRACES 2=IMPLANT 3=CONSULTATION
  price: number            // BigDecimal trong BE → number trong JSON
  durationMinutes: number
  active: boolean          // BE dùng "active", không phải "isActive"
  createdAt: string
  updatedAt: string
}

export interface CreateDentalServiceRequest {
  departmentId: number
  serviceName: string
  description?: string
  serviceType: number
  price: number
  durationMinutes: number
}

export interface UpdateDentalServiceRequest {
  departmentId: number
  serviceName: string
  description?: string
  serviceType: number
  price: number
  durationMinutes: number
}