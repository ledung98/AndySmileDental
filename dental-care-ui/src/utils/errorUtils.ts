// Lấy message lỗi từ response Axios hoặc fallback về default
export function getErrorMessage(err: unknown, fallback = 'Có lỗi xảy ra'): string {
  const e = err as { response?: { data?: { message?: string } } }
  return e?.response?.data?.message || fallback
}

// Chuẩn hóa lỗi command để các màn hình Queue xử lý thống nhất theo HTTP status và mã nghiệp vụ.
export function getCommandErrorMessage(err: unknown, fallback = 'Không thể thực hiện thao tác'): string {
  const e = err as { response?: { status?: number; data?: { message?: string } } }
  const status = e.response?.status
  const message = e.response?.data?.message ?? ''

  if (status === 403) return 'Bạn không có quyền thực hiện thao tác này. Dữ liệu đã được tải lại.'
  if (status === 404) return 'Dữ liệu không còn tồn tại. Danh sách đã được tải lại.'
  if (status === 409 && message.includes('IDEMPOTENCY_KEY_REUSED')) {
    return 'Yêu cầu đã thay đổi. Vui lòng đóng thao tác và thực hiện lại.'
  }
  if (status === 409 && message.includes('STATE_CONFLICT')) {
    return 'Dữ liệu vừa được người khác cập nhật. Danh sách đã được tải lại.'
  }
  if (status === 400) return message || 'Thông tin chưa hợp lệ, vui lòng kiểm tra lại.'
  return message || fallback
}

