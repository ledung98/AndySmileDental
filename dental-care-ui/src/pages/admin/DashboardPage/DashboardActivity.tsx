import { Activity, CalendarPlus, CircleDollarSign, CircleUserRound, Clock3, ReceiptText, ShieldAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import type { AdminPendingInvoices, AdminRecentActivity } from '../../../types/dashboard'
import { formatCurrency, relativeTime } from './dashboardUtils'
import { EmptyWidget } from './DashboardSkeleton'

interface Props { invoices: AdminPendingInvoices; activity: AdminRecentActivity }
const ACTIVITY_ICON_MAP: Partial<Record<string, typeof CircleDollarSign>> = {
  INVOICE_CREATED: ReceiptText,
  INVOICE_PAID: CircleDollarSign,
  BOOKING_CREATED: CalendarPlus,
  ACCOUNT_LOCKED: ShieldAlert,
  NO_SHOW: Activity,
}
const activityIcon = (type: string) => ACTIVITY_ICON_MAP[type] ?? CircleUserRound

export default function DashboardActivity({ invoices, activity }: Props) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])
  return <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
    <section className="card p-0! overflow-hidden"><div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4"><h2 className="flex items-center gap-2 text-sm font-medium text-neutral-800 dark:text-neutral-100"><ReceiptText size={17}/>Invoice chờ thu</h2><Link to="/admin/cashier" className="text-xs font-medium text-dental-600 hover:text-dental-700">Xem tất cả</Link></div>{invoices.invoices.length === 0 ? <EmptyWidget message="Không có invoice đang chờ thu" /> : <div className="overflow-x-auto"><table className="data-table w-full"><thead><tr><th>Bệnh nhân</th><th>Bác sĩ</th><th className="text-right">Số tiền</th><th className="text-right">Đã chờ</th></tr></thead><tbody>{invoices.invoices.map(invoice => { const overdue = now - new Date(invoice.pendingSince).getTime() > 7_200_000; return <tr key={invoice.invoiceId}><td className="font-medium text-neutral-800 dark:text-neutral-100">{invoice.patientName}</td><td>{invoice.doctorName}</td><td className="text-right font-medium">{formatCurrency(invoice.finalAmount)}</td><td className={`text-right ${overdue ? 'text-red-600' : 'text-neutral-500'}`}><span className="inline-flex items-center gap-1"><Clock3 size={12}/>{relativeTime(invoice.pendingSince, now)}</span></td></tr> })}</tbody></table></div>}</section>
    <section className="card p-0! overflow-hidden"><div className="border-b border-neutral-200 px-5 py-4"><h2 className="flex items-center gap-2 text-sm font-medium text-neutral-800 dark:text-neutral-100"><Activity size={17}/>Hoạt động gần đây</h2></div>{activity.activities.length === 0 ? <EmptyWidget message="Chưa có hoạt động gần đây" /> : <div className="max-h-80 overflow-y-auto divide-y divide-neutral-200">{activity.activities.map((item, index) => { const Icon = activityIcon(item.type); return <div key={`${item.occurredAt}-${index}`} className="flex gap-3 px-5 py-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-subtle text-dental-600"><Icon size={17}/></span><span className="min-w-0"><span className="block text-sm text-neutral-700 dark:text-neutral-200">{item.description}</span><span className="text-xs text-neutral-400">{relativeTime(item.occurredAt, now)}</span></span></div> })}</div>}</section>
  </div>
}
