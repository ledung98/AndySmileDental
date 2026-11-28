// Danh sách dịch vụ mang lại doanh thu trong tháng, thanh ngang một màu so với dịch vụ cao nhất
import type { AdminServiceRevenue } from '../../../types/dashboard'
import { formatCurrency, formatMillions } from './dashboardUtils'
import { EmptyWidget } from './DashboardSkeleton'

interface Props { data: AdminServiceRevenue }

export default function DashboardServiceRevenue({ data }: Props) {
  const max = Math.max(0, ...data.services.map(service => service.revenue))

  return (
    <article aria-labelledby="svc-rev-title" className="card flex flex-col gap-4 p-5 md:p-6">
      <div>
        <h2 id="svc-rev-title" className="text-base font-medium text-neutral-900">Dịch vụ mang lại doanh thu</h2>
        <p className="mt-1 text-[13px] text-neutral-500">Tháng {data.month}/{data.year}, xếp theo doanh thu đã thu</p>
      </div>
      {data.services.length === 0 ? <EmptyWidget message="Chưa có hoá đơn nào được thu trong tháng" /> : (
        <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
          {data.services.map(service => (
            <li key={service.serviceName} className="flex flex-col gap-1.5">
              <div className="flex justify-between gap-3 text-sm">
                <span className="min-w-0 truncate font-medium text-neutral-800">{service.serviceName}</span>
                <span className="adm-num shrink-0 text-neutral-600">
                  <span className="sr-only">{formatCurrency(service.revenue)}, </span>
                  <span aria-hidden="true">{formatMillions(service.revenue)} tr</span> · {service.bookingCount} lượt
                </span>
              </div>
              <div className="h-2 rounded bg-neutral-100" aria-hidden="true">
                <div className="h-2 rounded bg-[var(--ad-done)]" style={{ width: `${max > 0 ? Math.max(2, (service.revenue / max) * 100) : 0}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}
