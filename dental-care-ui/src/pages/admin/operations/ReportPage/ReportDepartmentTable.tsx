// Nhóm 2: Bảng thống kê theo khoa — đặt lịch, hoàn thành, doanh thu, đánh giá, tỉ trọng
import type { AdminReportResponse } from "../../../../api/reportApi";
import { formatVND, safePct } from "./reportUtils";

function Bar({ pct, color = "bg-teal-500" }: { pct: number; color?: string }) {
  return (
    <div className="w-full bg-neutral-100 rounded-xl h-2 overflow-hidden">
      <div
        className={`${color} h-2 rounded-xl transition-all duration-500`}
        style={{ width: `${Math.min(pct, 100)}%` }}
      />
    </div>
  );
}

export function ReportDepartmentTableSkeleton() {
  return (
    <div className="space-y-2">
      {[1, 2, 3].map((i) => (
        <div key={i} className="animate-pulse h-14 bg-neutral-100 rounded-2xl" />
      ))}
    </div>
  );
}

interface ReportDepartmentTableProps {
  data: AdminReportResponse;
}

export default function ReportDepartmentTable({ data }: ReportDepartmentTableProps) {
  if (data.byDepartment.length === 0) {
    return <p className="text-sm text-neutral-400">Không có dữ liệu</p>;
  }

  const maxBookings = Math.max(1, ...data.byDepartment.map((d) => d.totalBookings));

  return (
    <div className="data-table overflow-x-auto rounded-2xl border border-neutral-200">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-neutral-50 text-neutral-500 text-left">
            <th className="px-4 py-3 font-medium">Khoa</th>
            <th className="px-4 py-3 font-medium text-right">Đặt lịch</th>
            <th className="px-4 py-3 font-medium text-right">Hoàn thành</th>
            <th className="px-4 py-3 font-medium text-right">Doanh thu</th>
            <th className="px-4 py-3 font-medium text-right">Đánh giá</th>
            <th className="px-4 py-3 w-32">Tỉ trọng</th>
          </tr>
        </thead>
        <tbody>
          {data.byDepartment.map((dept) => (
            <tr key={dept.departmentName} className="border-t border-neutral-100">
              <td className="px-4 py-3 font-medium text-teal-700">{dept.departmentName}</td>
              <td className="px-4 py-3 text-right">{dept.totalBookings}</td>
              <td className="px-4 py-3 text-right text-teal-600">{dept.totalDone}</td>
              <td className="px-4 py-3 text-right">{formatVND(dept.revenueFromPaid)}</td>
              <td className="px-4 py-3 text-right">
                {dept.averageRating > 0 ? `${dept.averageRating.toFixed(1)} ★` : "—"}
              </td>
              <td className="px-4 py-3">
                <Bar pct={safePct(dept.totalBookings, maxBookings)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
