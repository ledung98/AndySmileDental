export const formatCurrency = (value: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value)

export const formatDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" })

export const formatShortDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" })

export const formatTime = (value: string) => value.slice(0, 5)

export const percent = (current: number, total: number) => total > 0 ? Math.min(100, Math.round(current * 100 / total)) : 0

export const PLAN_TYPE_LABEL: Record<number, string> = { 0: "Niềng răng", 1: "Implant" }

// Ngày dạng dd/MM từ chuỗi yyyy-MM-dd
export const dayMonth = (value: string) => `${value.slice(8, 10)}/${value.slice(5, 7)}`;
