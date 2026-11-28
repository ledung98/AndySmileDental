// Bốn chỉ số tháng: doanh thu đã thu, chờ thu, bệnh nhân mới, tỉ lệ hoàn thành, mỗi số kèm so sánh kỳ trước
import type { AdminCompletionRate, AdminPatientSummary, AdminPendingSummary, AdminRevenueSummary } from '../../../types/dashboard'
import { formatMillions, formatSignedPercent } from './dashboardUtils'

interface Props {
  revenue: AdminRevenueSummary
  // null khi API hoá đơn chờ thu lỗi, thẻ Chờ thu hiện thông báo thay vì số sai
  pending: AdminPendingSummary | null
  patients: AdminPatientSummary
  completion: AdminCompletionRate
}

type Tone = 'good' | 'warn' | 'crit' | 'neutral'

// Chip trạng thái luôn có chữ, không truyền nghĩa chỉ bằng màu
const TONE_CLASS: Record<Tone, string> = {
  good: 'badge badge-success',
  warn: 'badge badge-warning',
  crit: 'badge badge-danger',
  neutral: 'badge badge-neutral',
}

export default function DashboardKpiCards({ revenue, pending, patients, completion }: Props) {
  const revenueUp = revenue.paidRevenueThisMonth >= revenue.paidRevenueLastMonth
  const patientDiff = patients.newPatientsThisMonth - patients.newPatientsLastMonth
  const noShowRate = completion.eligibleAppointmentsThisMonth === 0
    ? 0
    : (completion.noShowAppointmentsThisMonth * 100) / completion.eligibleAppointmentsThisMonth

  const cards: { label: string; value: string; unit: string; chip: string; tone: Tone; note: string }[] = [
    {
      label: 'Doanh thu đã thu',
      value: formatMillions(revenue.paidRevenueThisMonth),
      unit: 'tr',
      chip: formatSignedPercent(revenue.paidRevenueThisMonth, revenue.paidRevenueLastMonth),
      tone: revenueUp ? 'good' : 'crit',
      note: 'so với tháng trước',
    },
    pending
      ? {
          label: 'Chờ thu',
          value: formatMillions(pending.pendingAmount),
          unit: 'tr',
          chip: pending.overdueCount > 0 ? `${pending.overdueCount} quá ${pending.overdueThresholdHours} giờ` : 'Đúng hạn',
          tone: pending.overdueCount > 0 ? 'warn' : 'good',
          note: `${pending.pendingCount} hoá đơn`,
        }
      : { label: 'Chờ thu', value: '...', unit: '', chip: 'Chưa tải được', tone: 'neutral', note: 'Bấm Làm mới để thử lại' },
    {
      label: 'Bệnh nhân mới',
      value: String(patients.newPatientsThisMonth),
      unit: '',
      chip: `${patientDiff >= 0 ? '+' : ''}${patientDiff}`,
      tone: patientDiff >= 0 ? 'good' : 'crit',
      note: 'so với tháng trước',
    },
    {
      label: 'Tỉ lệ hoàn thành',
      value: completion.completionRate.toLocaleString('vi-VN', { maximumFractionDigits: 1 }),
      unit: '%',
      chip: `Không đến ${noShowRate.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`,
      tone: noShowRate >= 5 ? 'crit' : noShowRate > 0 ? 'warn' : 'neutral',
      note: `${completion.eligibleAppointmentsThisMonth} lịch đã qua`,
    },
  ]

  return (
    <section aria-label="Chỉ số tháng này" className="grid grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-4">
      {cards.map(card => (
        <article key={card.label} className="card flex flex-col gap-2.5 p-5">
          <span className="text-sm font-medium text-neutral-600">{card.label}</span>
          <span className="adm-num text-3xl font-medium leading-tight tracking-tight text-neutral-900">
            {card.value}
            {card.unit && <span className="ml-1 text-base font-medium text-neutral-500">{card.unit}</span>}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`${TONE_CLASS[card.tone]} adm-num`}>{card.chip}</span>
            <span className="text-[13px] text-neutral-500">{card.note}</span>
          </div>
        </article>
      ))}
    </section>
  )
}
