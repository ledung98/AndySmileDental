// Mục tiêu tỉ lệ vắng và huỷ của phòng khám, tính theo phần trăm. Tạm đặt ở đây, sẽ đọc từ cấu hình Backend khi có endpoint
export const LOST_RATE_TARGET = 15
export const formatCurrency =(value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(value)
export const formatCompactCurrency = (value: number) => `${(value / 1_000_000).toLocaleString('vi-VN')} tr`
export const percentChange = (current: number, previous: number) => previous === 0 ? (current > 0 ? 100 : 0) : Math.round(((current - previous) / previous) * 100)
export const relativeTime = (value: string, now = Date.now()) => {
  const minutes = Math.max(0, Math.floor((now - new Date(value).getTime()) / 60_000))
  if (minutes < 1) return 'Vừa xong'
  if (minutes < 60) return `${minutes} phút trước`
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? `${hours} giờ trước` : `${Math.floor(hours / 24)} ngày trước`
}
export const chartTooltipStyle = { borderRadius: 12, border: '1px solid var(--color-neutral-200)', backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-neutral-800)', fontSize: 12 }

// Đổi số tiền sang đơn vị triệu, một chữ số thập phân, ví dụ 367400000 thành "367,4"
export const formatMillions = (value: number) => (value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1, minimumFractionDigits: value % 1_000_000 === 0 ? 0 : 1 })
// Chuỗi phần trăm có dấu, ví dụ "+4,7%" hoặc "-2%"
export const formatSignedPercent = (current: number, previous: number) => {
  if (previous === 0) return current > 0 ? 'Mới phát sinh' : 'Không đổi'
  const change = ((current - previous) / previous) * 100
  const text = Math.abs(change).toLocaleString('vi-VN', { maximumFractionDigits: 1 })
  return `${change >= 0 ? '+' : '-'}${text}%`
}
// Ngày dạng dd/MM từ chuỗi yyyy-MM-dd, không lệch múi giờ
export const formatDayMonth = (isoDate: string) => {
  const [, month, day] = isoDate.split('-')
  return `${day}/${month}`
}
