import api from './axios'
import type { ApiResponse } from '../types/common'

export interface NotificationItem {
  notificationId: string
  title: string
  content: string
  notificationType: number // 0=BOOKING 1=SCHEDULE 2=PAYMENT 3=RATING 4=SYSTEM
  referenceId: string | null
  read: boolean
  readAt: string | null
  createdAt: string
}

// Lấy danh sách tất cả thông báo của bệnh nhân đang đăng nhập
export const getMyNotifications = () =>
  api.get<ApiResponse<NotificationItem[]>>('/patient/notifications')

// Lấy số lượng thông báo chưa đọc để hiển thị badge
export const getUnreadCount = () =>
  api.get<ApiResponse<number>>('/patient/notifications/unread-count')

// Đánh dấu một thông báo cụ thể là đã đọc
export const markAsRead = (notificationId: string) =>
  api.patch<ApiResponse<NotificationItem>>(`/patient/notifications/${notificationId}/read`)

// Đánh dấu tất cả thông báo là đã đọc
export const markAllAsRead = () =>
  api.patch<ApiResponse<void>>('/patient/notifications/read-all')
