// Types cho Room — khớp 100% với RoomResponse.java BE
export interface RoomResponse {
  roomId: number
  departmentId: number
  departmentName: string
  roomName: string
  description: string | null
  active: boolean          // BE dùng "active", không phải "isActive"
  // Lưu ý: RoomResponse không có createdAt, updatedAt
}

export interface CreateRoomRequest {
  departmentId: number
  roomName: string
  description?: string
}

export interface UpdateRoomRequest {
  departmentId: number
  roomName: string
  description?: string
}