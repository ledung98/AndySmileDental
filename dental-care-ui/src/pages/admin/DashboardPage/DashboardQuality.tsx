// Chất lượng và thanh toán của kỳ: hồ sơ bệnh án chưa hoàn tất, đánh giá, cơ cấu phương thức thanh toán
import type { AdminQualitySummary } from '../../../types/dashboard'
import { formatMillions } from './dashboardUtils'

interface Props { data: AdminQualitySummary; periodLabel: string }

const METHOD_LABEL: Record<number, string> = { 0: 'Tại quầy', 1: 'VNPay' }

export default function DashboardQuality({ data, periodLabel }: Props) {
  const totalAmount = data.paymentMethods.reduce((sum, item) => sum + item.amount, 0)
  const hasIncomplete = data.incompleteRecords > 0
  const hasLow = data.lowRatings > 0

  return (
    <article aria-labelledby="quality-title" className="card flex flex-col gap-4 p-5 md:p-6">
      <div>
        <h2 id="quality-title" className="text-base font-medium text-ink">Chất lượng và thanh toán</h2>
        <p className="mt-1 text-sm text-muted">{periodLabel}</p>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className={`rounded-xl p-3 ${hasIncomplete ? 'bg-warning-soft' : 'bg-surface-subtle'}`}>
          <span className={`adm-num block text-xl font-medium ${hasIncomplete ? 'text-warning' : 'text-ink'}`}>
            {data.incompleteRecords}<span className="text-sm font-normal text-muted"> / {data.finishedBookings} ca</span>
          </span>
          <span className={`text-xs ${hasIncomplete ? 'text-warning' : 'text-muted'}`}>hồ sơ bệnh án chưa có chẩn đoán cuối</span>
        </div>
        <div className="rounded-xl bg-surface-subtle p-3">
          <span className="adm-num block text-xl font-medium text-ink">
            {data.averageRating === null ? 'Chưa có' : <>{data.averageRating.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}<span className="text-sm font-normal text-muted"> / 5 sao</span></>}
          </span>
          <span className="text-xs text-muted">điểm đánh giá trung bình ({data.totalRatings} lượt)</span>
        </div>
        <div className={`rounded-xl p-3 ${hasLow ? 'bg-danger-soft' : 'bg-surface-subtle'}`}>
          <span className={`adm-num block text-xl font-medium ${hasLow ? 'text-danger' : 'text-ink'}`}>{data.lowRatings}</span>
          <span className={`text-xs ${hasLow ? 'text-danger' : 'text-muted'}`}>đánh giá từ {data.lowRatingMaxScore} sao trở xuống</span>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <h3 className="text-sm font-medium text-ink">Hoá đơn đã thu theo phương thức</h3>
        {data.paymentMethods.length === 0 || totalAmount <= 0 ? (
          <p className="text-sm text-muted">Chưa có hoá đơn nào được thu trong kỳ này</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {data.paymentMethods.map(item => {
              const percent = Math.round((item.amount / totalAmount) * 100)
              return (
                <li key={item.method} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
                  <span className="font-medium text-ink">{METHOD_LABEL[item.method] ?? 'Khác'}</span>
                  <div className="h-2.5 rounded-full bg-surface-subtle" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={`${METHOD_LABEL[item.method] ?? 'Khác'} chiếm ${percent}% doanh thu`}>
                    <div className="h-2.5 rounded-full bg-[var(--ad-done)]" style={{ width: `${percent}%` }} />
                  </div>
                  <span className="adm-num text-right text-muted">{formatMillions(item.amount)} tr · {item.invoiceCount} HĐ · {percent}%</span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </article>
  )
}
