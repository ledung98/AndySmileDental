export const formatCurrency = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(value)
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
