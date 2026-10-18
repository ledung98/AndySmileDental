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
    <div className="card rounded-2xl border border-neutral-200 p-4 flex flex-col gap-1">
      <span className="text-xs text-neutral-500">{label}</span>
      <span className={`text-2xl font-medium ${accent ?? "text-teal-700"}`}>
        {value}
      </span>
      {sub && <span className="text-xs text-neutral-400">{sub}</span>}
    </div>
  );
}

export function ReportSummaryCardsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} className="card animate-pulse h-24 bg-neutral-100 rounded-2xl" />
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
        accent="text-teal-600"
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
        accent="text-red-500"
      />
      <SummaryCard
        label="Doanh thu (đã thu)"
        value={formatVND(data.revenueFromPaid)}
        accent="text-teal-700"
      />
      <SummaryCard
        label="Chưa thu"
        value={formatVND(data.outstandingUnpaid)}
        accent="text-amber-600"
      />
      <SummaryCard label="Bệnh nhân mới" value={data.newPatients} />
    </div>
  );
}
