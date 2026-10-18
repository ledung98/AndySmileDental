// Nhóm 3: Bảng thống kê theo bác sĩ — đặt lịch, hoàn thành, không đến, đánh giá, tỉ trọng
import type { AdminReportResponse } from "../../../../api/reportApi";
import { safePct } from "./reportUtils";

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

export function ReportDoctorTableSkeleton() {
  return (
    <div className="space-y-2">
      {[1, 2, 3].map((i) => (
        <div key={i} className="animate-pulse h-14 bg-neutral-100 rounded-2xl" />
      ))}
    </div>
  );
}

interface ReportDoctorTableProps {
  data: AdminReportResponse;
}

export default function ReportDoctorTable({ data }: ReportDoctorTableProps) {
  if (data.byDoctor.length === 0) {
    return <p className="text-sm text-neutral-400">Không có dữ liệu</p>;
  }

  const maxBookings = Math.max(1, ...data.byDoctor.map((d) => d.totalBookings));

  return (
    <div className="data-table overflow-x-auto rounded-2xl border border-neutral-200">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-neutral-50 text-neutral-500 text-left">
            <th className="px-4 py-3 font-medium">Bác sĩ</th>
            <th className="px-4 py-3 font-medium text-right">Đặt lịch</th>
            <th className="px-4 py-3 font-medium text-right">Hoàn thành</th>
            <th className="px-4 py-3 font-medium text-right">Không đến</th>
            <th className="px-4 py-3 font-medium text-right">Đánh giá</th>
            <th className="px-4 py-3 w-32">Tỉ trọng</th>
          </tr>
        </thead>
        <tbody>
          {data.byDoctor.map((doc) => (
            <tr key={doc.staffId} className="border-t border-neutral-100">
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  {doc.avatarUrl ? (
                    <img
                      src={doc.avatarUrl}
                      alt={doc.fullName}
                      className="w-7 h-7 rounded-full object-cover border border-neutral-200"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-teal-100 flex items-center justify-center text-teal-600 text-xs font-medium">
                      {doc.fullName.charAt(0)}
                    </div>
                  )}
                  <span className="font-medium text-teal-700">{doc.fullName}</span>
                </div>
              </td>
              <td className="px-4 py-3 text-right">{doc.totalBookings}</td>
              <td className="px-4 py-3 text-right text-teal-600">{doc.totalDone}</td>
              <td className="px-4 py-3 text-right text-red-500">{doc.totalNoShow}</td>
              <td className="px-4 py-3 text-right">
                {doc.averageRating > 0 ? `${doc.averageRating.toFixed(1)} ★` : "—"}
              </td>
              <td className="px-4 py-3">
                <Bar pct={safePct(doc.totalBookings, maxBookings)} color="bg-teal-600/60" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
