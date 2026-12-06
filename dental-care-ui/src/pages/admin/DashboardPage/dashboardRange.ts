// Bộ lọc thời gian dùng chung của dashboard Admin: đổi lựa chọn thành khoảng from/to dạng yyyy-MM-dd

export type RangeKey = '7d' | '30d' | 'thisMonth' | 'lastMonth' | 'pickMonth' | 'thisYear'

export interface DashboardRange { from: string; to: string; label: string }

export const RANGE_OPTIONS: { key: RangeKey; label: string }[] = [
  { key: '7d', label: '7 ngày' },
  { key: '30d', label: '30 ngày' },
  { key: 'thisMonth', label: 'Tháng này' },
  { key: 'lastMonth', label: 'Tháng trước' },
  { key: 'pickMonth', label: 'Chọn tháng' },
  { key: 'thisYear', label: 'Năm nay' },
]

// Định dạng ngày theo giờ địa phương, tránh lệch múi giờ của toISOString
export const toIsoDate = (date: Date) => {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

// Ngày cuối của tháng (monthIndex bắt đầu từ 0)
const endOfMonth = (year: number, monthIndex: number) => new Date(year, monthIndex + 1, 0)

// Giá trị input month mặc định: tháng hiện tại dạng yyyy-MM
export const currentMonthValue = (now = new Date()) => toIsoDate(now).slice(0, 7)

// Tính khoảng thời gian từ lựa chọn. Kiểu tháng gửi nguyên cả tháng (tháng đang chạy chỉ đến hôm nay);
// kỳ trước do BE tự suy ra theo quy tắc cùng số ngày ngay trước from.
export const resolveRange = (key: RangeKey, pickedMonth: string, now = new Date()): DashboardRange => {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  switch (key) {
    case '7d': {
      const from = new Date(today); from.setDate(from.getDate() - 6)
      return { from: toIsoDate(from), to: toIsoDate(today), label: '7 ngày gần nhất' }
    }
    case '30d': {
      const from = new Date(today); from.setDate(from.getDate() - 29)
      return { from: toIsoDate(from), to: toIsoDate(today), label: '30 ngày gần nhất' }
    }
    case 'thisMonth':
      return { from: toIsoDate(new Date(today.getFullYear(), today.getMonth(), 1)), to: toIsoDate(today), label: `Tháng ${today.getMonth() + 1}/${today.getFullYear()}` }
    case 'lastMonth': {
      const first = new Date(today.getFullYear(), today.getMonth() - 1, 1)
      return { from: toIsoDate(first), to: toIsoDate(endOfMonth(first.getFullYear(), first.getMonth())), label: `Tháng ${first.getMonth() + 1}/${first.getFullYear()}` }
    }
    case 'pickMonth': {
      const [yearText, monthText] = (pickedMonth || currentMonthValue(now)).split('-')
      const year = Number(yearText)
      const monthIndex = Number(monthText) - 1
      const first = new Date(year, monthIndex, 1)
      const last = endOfMonth(year, monthIndex)
      // Tháng đang chạy hoặc tháng tương lai thì chỉ lấy đến hôm nay
      const to = last > today ? today : last
      return { from: toIsoDate(first), to: toIsoDate(to < first ? first : to), label: `Tháng ${monthIndex + 1}/${year}` }
    }
    case 'thisYear':
      return { from: toIsoDate(new Date(today.getFullYear(), 0, 1)), to: toIsoDate(today), label: `Năm ${today.getFullYear()}` }
  }
}
