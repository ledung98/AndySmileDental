// Trang báo cáo thống kê — điều phối fetch và layout 4 nhóm section
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { getMonthlyReport, type AdminReportResponse } from "../../../api/reportApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import PageHeader from "../../../components/ui/PageHeader";
import { exportReportToCsv } from "./ReportPage/reportUtils";
import ReportSummaryCards, { ReportSummaryCardsSkeleton } from "./ReportPage/ReportSummaryCards";
import ReportDepartmentTable, { ReportDepartmentTableSkeleton } from "./ReportPage/ReportDepartmentTable";
import ReportDoctorTable, { ReportDoctorTableSkeleton } from "./ReportPage/ReportDoctorTable";
import ReportServiceBreakdown, { ReportServiceBreakdownSkeleton } from "./ReportPage/ReportServiceBreakdown";

export default function ReportPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [data, setData] = useState<AdminReportResponse | null>(null);
  const [loading, setLoading] = useState(false);

  // Gọi API lấy báo cáo theo tháng/năm đang chọn
  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getMonthlyReport({ month, year });
      setData(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải báo cáo"));
    } finally {
      setLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    const timer = setTimeout(() => fetchReport(), 0);
    return () => clearTimeout(timer);
  }, [fetchReport]);

  const years = [now.getFullYear() - 2, now.getFullYear() - 1, now.getFullYear()];

  return (
    <div className="space-y-8">
      {/* Header + bộ lọc tháng/năm */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader
          breadcrumb={[{ label: "Quản trị" }, { label: "Báo cáo" }]}
          title="Báo cáo theo tháng"
          subtitle="Thống kê hoạt động phòng khám trong tháng đã chọn"
        />
        <div className="flex gap-2 items-center shrink-0">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-dental-400"
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>Tháng {m}</option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-dental-400"
          >
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <button
            onClick={fetchReport}
            disabled={loading}
            className="btn btn-secondary disabled:opacity-50"
          >
            {loading ? "Đang tải..." : "Xem"}
          </button>
          <button
            onClick={() => data && exportReportToCsv(data, month, year)}
            disabled={loading || !data}
            className="btn btn-primary disabled:opacity-50"
          >
            Xuất CSV
          </button>
        </div>
      </div>

      {/* Nhóm 1: Tổng quan */}
      {loading || !data ? (
        <ReportSummaryCardsSkeleton />
      ) : (
        <ReportSummaryCards data={data} />
      )}

      {/* Nhóm 2: Theo khoa */}
      <section>
        <h2 className="text-base font-medium text-neutral-700 mb-3">Theo khoa</h2>
        {loading || !data ? (
          <ReportDepartmentTableSkeleton />
        ) : (
          <ReportDepartmentTable data={data} />
        )}
      </section>

      {/* Nhóm 3: Theo bác sĩ */}
      <section>
        <h2 className="text-base font-medium text-neutral-700 mb-3">Theo bác sĩ</h2>
        {loading || !data ? (
          <ReportDoctorTableSkeleton />
        ) : (
          <ReportDoctorTable data={data} />
        )}
      </section>

      {/* Nhóm 4: Phân loại dịch vụ + Top 5 */}
      {loading || !data ? (
        <ReportServiceBreakdownSkeleton />
      ) : (
        <ReportServiceBreakdown data={data} />
      )}
    </div>
  );
}
