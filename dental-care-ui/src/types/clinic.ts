// Thông tin liên hệ công khai của phòng khám, khớp ClinicInfoResponse ở Backend
export interface ClinicInfo {
  name?: string
  phone?: string
  email?: string
  address?: string
  workingHours: string[]
  mapUrl?: string
}
