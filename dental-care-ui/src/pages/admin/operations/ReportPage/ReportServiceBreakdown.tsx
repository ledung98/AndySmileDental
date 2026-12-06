// Nhóm 4: Phân loại dịch vụ + Top 5 đặt nhiều nhất + Top 5 hoàn thành nhiều nhất
import type { AdminReportResponse } from "../../../../api/reportApi";
import { safePct, serviceTypeLabel } from "./reportUtils";

function Bar({ pct, color = "bg-brand" }: { pct: number; color?: string }) {
  return (
    <div className="w-full bg-surface-subtle rounded-xl h-2 overflow-hidden">
      <div
        className={`${color} h-2 rounded-xl transition-all duration-500`}
        style={{ width: `${Math.min(pct, 100)}%` }}
      />
    </div>
  );
}

function CardSkeleton({ rows }: { rows: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="animate-pulse h-8 bg-surface-subtle rounded-xl" />
      ))}
    </div>
  );
}

export function ReportServiceBreakdownSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {[4, 5, 5].map((rows, i) => (
        <div key={i} className="card rounded-2xl border border-line p-5">
          <div className="animate-pulse h-5 bg-surface-subtle rounded w-40 mb-4" />
          <CardSkeleton rows={rows} />
        </div>
      ))}
    </div>
  );
}

interface ReportServiceBreakdownProps {
  data: AdminReportResponse;
}

export default function ReportServiceBreakdown({ data }: ReportServiceBreakdownProps) {
  const maxTopCount = Math.max(
    1,
    ...data.top5ServicesByBooking.map((s) => s.count),
    ...data.top5ServicesByDone.map((s) => s.count),
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Phân loại dịch vụ */}
      <section className="card rounded-2xl border border-line p-5">
        <h2 className="text-base font-medium text-brand mb-4">Phân loại dịch vụ</h2>
        {data.byServiceType.length === 0 ? (
          <p className="text-sm text-muted">Không có dữ liệu</p>
        ) : (
          <div className="space-y-4">
            {data.byServiceType.map((st) => (
              <div key={st.serviceType} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="badge">
                    {serviceTypeLabel[st.serviceType] ?? st.serviceType}
                  </span>
                  <span className="text-muted">
                    {st.count} ({st.percentage.toFixed(1)}%)
                  </span>
                </div>
                <Bar pct={st.percentage} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Top 5 đặt nhiều nhất */}
      <section className="card rounded-2xl border border-line p-5">
        <h2 className="text-base font-medium text-brand mb-4">5 dịch vụ được đặt nhiều nhất</h2>
        {data.top5ServicesByBooking.length === 0 ? (
          <p className="text-sm text-muted">Không có dữ liệu</p>
        ) : (
          <div className="space-y-4">
            {data.top5ServicesByBooking.map((svc, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-brand truncate">{svc.serviceName}</p>
                    <p className="text-xs text-muted">{svc.departmentName}</p>
                  </div>
                  <span className="ml-2 text-muted shrink-0">{svc.count}</span>
                </div>
                <Bar pct={safePct(svc.count, maxTopCount)} color="bg-brand" />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Top 5 hoàn thành nhiều nhất */}
      <section className="card rounded-2xl border border-line p-5">
        <h2 className="text-base font-medium text-brand mb-4">5 dịch vụ hoàn thành nhiều nhất</h2>
        {data.top5ServicesByDone.length === 0 ? (
          <p className="text-sm text-muted">Không có dữ liệu</p>
        ) : (
          <div className="space-y-4">
            {data.top5ServicesByDone.map((svc, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-brand truncate">{svc.serviceName}</p>
                    <p className="text-xs text-muted">{svc.departmentName}</p>
                  </div>
                  <span className="ml-2 text-muted shrink-0">{svc.count}</span>
                </div>
                <Bar pct={safePct(svc.count, maxTopCount)} color="bg-brand/50" />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
