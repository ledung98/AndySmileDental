// Nhóm 1: 7 card số liệu tổng quan (tổng đặt, hoàn thành, huỷ, no-show, doanh thu, chưa thu, bệnh nhân mới)
import type { AdminReportResponse } from "../../../../api/reportApi";
import { formatVND, safePct } from "./reportUtils";

function SummaryCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
}) {
  return (
    <div className="card rounded-2xl border border-line p-4 flex flex-col gap-1">
      <span className="text-xs text-muted">{label}</span>
      <span className={`text-2xl font-medium ${accent ?? "text-brand"}`}>
        {value}
      </span>
      {sub && <span className="text-xs text-muted">{sub}</span>}
    </div>
  );
}

export function ReportSummaryCardsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} className="card animate-pulse h-24 bg-surface-subtle rounded-2xl" />
      ))}
    </div>
  );
}

interface ReportSummaryCardsProps {
  data: AdminReportResponse;
}

export default function ReportSummaryCards({ data }: ReportSummaryCardsProps) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <SummaryCard label="Tổng lượt đặt" value={data.totalBookings} />
      <SummaryCard
        label="Hoàn thành"
        value={data.totalDone}
        sub={`${safePct(data.totalDone, data.totalBookings)}% tổng đặt`}
        accent="text-brand"
      />
      <SummaryCard
        label="Đã huỷ"
        value={data.totalCancelled}
        sub={`${safePct(data.totalCancelled, data.totalBookings)}% tổng đặt`}
        accent="text-amber-500"
      />
      <SummaryCard
        label="Không đến"
        value={data.totalNoShow}
        sub={`${safePct(data.totalNoShow, data.totalBookings)}% tổng đặt`}
        accent="text-danger"
      />
      <SummaryCard
        label="Doanh thu (đã thu)"
        value={formatVND(data.revenueFromPaid)}
        accent="text-brand"
      />
      <SummaryCard
        label="Chưa thu"
        value={formatVND(data.outstandingUnpaid)}
        accent="text-warning"
      />
      <SummaryCard label="Bệnh nhân mới" value={data.newPatients} />
    </div>
  );
}
