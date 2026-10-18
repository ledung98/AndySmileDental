
export interface SystemConfigResponse {
  configKey: string
  configValue: string
  description: string | null
  updatedAt: string // ISO string từ LocalDateTime
}

export interface UpdateSystemConfigRequest {
  configValue: string
  description?: string
}