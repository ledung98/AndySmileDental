import { CalendarDays, CircleCheck, UserRoundPlus, WalletCards } from 'lucide-react'
import type { AdminCompletionRate, AdminPatientSummary, AdminRevenueSummary, AdminTodaySummary } from '../../../types/dashboard'
import { formatCurrency, percentChange } from './dashboardUtils'

interface Props { data: [AdminTodaySummary, AdminRevenueSummary, AdminPatientSummary, AdminCompletionRate] }

const Change = ({ value }: { value: number }) => <span className={value >= 0 ? 'text-teal-600' : 'text-red-600'}>{value >= 0 ? '↑' : '↓'} {Math.abs(value)}% so với tháng trước</span>

export default function DashboardStatCards({ data: [today, revenue, patients, completion] }: Props) {
  const cards = [
    { label: 'Lịch hẹn hôm nay', value: today.totalAppointmentsToday.toLocaleString('vi-VN'), note: `${today.checkedInAppointmentsToday} / ${today.totalAppointmentsToday} đã check-in`, icon: CalendarDays, style: 'bg-teal-50 text-teal-600 dark:bg-teal-950/40' },
    { label: 'Doanh thu tháng này', value: formatCurrency(revenue.paidRevenueThisMonth), note: <Change value={percentChange(revenue.paidRevenueThisMonth, revenue.paidRevenueLastMonth)} />, icon: WalletCards, style: 'bg-dental-50 text-dental-600 dark:bg-dental-950/40' },
    { label: 'Bệnh nhân mới tháng này', value: patients.newPatientsThisMonth.toLocaleString('vi-VN'), note: <Change value={percentChange(patients.newPatientsThisMonth, patients.newPatientsLastMonth)} />, icon: UserRoundPlus, style: 'bg-teal-50 text-teal-600 dark:bg-teal-950/40' },
    { label: 'Tỉ lệ hoàn thành', value: `${completion.completionRate.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`, note: `${completion.noShowAppointmentsThisMonth} lịch không đến trong tháng`, icon: CircleCheck, style: 'bg-dental-50 text-dental-600 dark:bg-dental-950/40' },
  ]
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(({ label, value, note, icon: Icon, style }) => <article key={label} className="card"><div className="mb-4 flex items-start justify-between gap-3"><p className="text-sm font-medium text-neutral-500">{label}</p><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${style}`}><Icon size={20} /></span></div><p className="mb-2 text-2xl font-medium text-neutral-900 dark:text-neutral-50">{value}</p><p className="text-xs text-neutral-500">{note}</p></article>)}</div>
}
