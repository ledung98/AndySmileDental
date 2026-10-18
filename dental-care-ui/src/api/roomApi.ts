import api from './axios'
import type { ApiResponse } from '../types/common'
import type { PageResponse } from '../types/common'
import type { RoomResponse, CreateRoomRequest, UpdateRoomRequest } from '../types/room'

// Lấy danh sách phòng — param "departmentId", "active" (không phải "isActive")
export const getRooms = (params?: {
  page?: number
  size?: number
  departmentId?: number
  active?: boolean     // BE Room nhận "active", không phải "isActive"
}) => api.get<ApiResponse<PageResponse<RoomResponse>>>('/admin/rooms', { params })

// Tạo phòng mới
export const createRoom = (data: CreateRoomRequest) =>
  api.post<ApiResponse<RoomResponse>>('/admin/rooms', data)

// Cập nhật phòng
export const updateRoom = (id: number, data: UpdateRoomRequest) =>
  api.put<ApiResponse<RoomResponse>>(`/admin/rooms/${id}`, data)

// Xoá mềm phòng
export const deleteRoom = (id: number) =>
  api.delete<ApiResponse<void>>(`/admin/rooms/${id}`)

// Bật/tắt trạng thái active phòng
export const toggleRoomActive = (id: number) =>
  api.patch<ApiResponse<RoomResponse>>(`/admin/rooms/${id}/toggle-active`)
