// Thẻ chỉ số không trùng nhóm tổng quan theo kỳ: chờ thu và bệnh nhân mới (doanh thu, tỉ lệ hoàn tất nằm ở nhóm tổng quan)
import type { AdminPatientSummary, AdminPendingSummary } from '../../../types/dashboard'
import { formatMillions } from './dashboardUtils'

interface Props {
  // null khi API hoá đơn chờ thu lỗi, thẻ Chờ thu hiện thông báo thay vì số sai
  pending: AdminPendingSummary | null
  patients: AdminPatientSummary
}

type Tone = 'good' | 'warn' | 'crit' | 'neutral'

// Chip trạng thái luôn có chữ, không truyền nghĩa chỉ bằng màu
const TONE_CLASS: Record<Tone, string> = {
  good: 'badge badge-success',
  warn: 'badge badge-warning',
  crit: 'badge badge-danger',
  neutral: 'badge badge-neutral',
}

export default function DashboardKpiCards({ pending, patients }: Props) {
  const patientDiff = patients.newPatientsThisMonth - patients.newPatientsLastMonth

  const cards: { label: string; value: string; unit: string; chip: string; tone: Tone; note: string }[] = [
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
      note: 'tháng này so với tháng trước',
    },
  ]

  return (
    <section aria-label="Chỉ số khác" className="grid grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-4">
      {cards.map(card => (
        <article key={card.label} className="card flex flex-col gap-2.5 p-5">
          <span className="text-sm font-medium text-muted">{card.label}</span>
          <span className="adm-num text-3xl font-medium leading-tight tracking-tight text-ink">
            {card.value}
            {card.unit && <span className="ml-1 text-base font-medium text-muted">{card.unit}</span>}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`${TONE_CLASS[card.tone]} adm-num`}>{card.chip}</span>
            <span className="text-[13px] text-muted">{card.note}</span>
          </div>
        </article>
      ))}
    </section>
  )
}
