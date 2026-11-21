import { useEffect, useState } from "react";
import PageHeader from "../../../components/ui/PageHeader";
import { getReceptionistCharts, getReceptionistPendingInvoices, getReceptionistStatCards, getReceptionistTodayTimeline } from "../../../api/dashboardApi";
import type { ReceptionistCashierSummary, ReceptionistCheckinQueue, ReceptionistPeakHours, ReceptionistPendingInvoices, ReceptionistTodayTimeline, ReceptionistWeeklyTrend } from "../../../types/dashboard";
import DashboardCharts from "./DashboardCharts";
import DashboardInvoices from "./DashboardInvoices";
import { ErrorWidget, WidgetSkeleton } from "./DashboardSkeleton";
import { DashboardStatCards, TimelineAndActions } from "./DashboardWidgets";
import { POLLING_INTERVAL_MS } from "./dashboardUtils";

type StatData = [ReceptionistCheckinQueue, ReceptionistCashierSummary];
type ChartData = [ReceptionistWeeklyTrend, ReceptionistPeakHours];
type Section = "stats" | "timeline" | "charts" | "invoices";

export default function ReceptionistDashboardPage() {
  const [stats, setStats] = useState<StatData | null>(null);
  const [timeline, setTimeline] = useState<ReceptionistTodayTimeline | null>(null);
  const [charts, setCharts] = useState<ChartData | null>(null);
  const [pending, setPending] = useState<ReceptionistPendingInvoices | null>(null);
  const [errors, setErrors] = useState<Section[]>([]);

  useEffect(() => {
    let active = true;
    const fail = (section: Section) => active && setErrors(current => current.includes(section) ? current : [...current, section]);
    // Polling chỉ cập nhật dữ liệu vận hành, giữ nguyên dữ liệu cũ để tránh nhấp nháy skeleton.
    const loadRealtime = (initial = false, includeInvoices = true) => {
      getReceptionistStatCards().then(data => active && setStats(data)).catch(() => initial && fail("stats"));
      getReceptionistTodayTimeline().then(data => active && setTimeline(data)).catch(() => initial && fail("timeline"));
      if (includeInvoices) {
        getReceptionistPendingInvoices().then(data => active && setPending(data)).catch(() => initial && fail("invoices"));
      }
    };
    // Ưu tiên stat và timeline, sau đó mới khởi động biểu đồ và bảng cuối trang.
    loadRealtime(true, false);
    const chartTimer = window.setTimeout(() => getReceptionistCharts().then(data => active && setCharts(data)).catch(() => fail("charts")), 100);
    const invoiceTimer = window.setTimeout(() => getReceptionistPendingInvoices().then(data => active && setPending(data)).catch(() => fail("invoices")), 200);
    const polling = window.setInterval(() => loadRealtime(false), POLLING_INTERVAL_MS);
    return () => { active = false; window.clearTimeout(chartTimer); window.clearTimeout(invoiceTimer); window.clearInterval(polling); };
  }, []);

  const hasError = (section: Section) => errors.includes(section);
  return <div className="space-y-6 animate-fadeIn"><PageHeader breadcrumb={[{ label: "Lễ tân" }]} title="Tổng quan vận hành" subtitle={new Date().toLocaleDateString("vi-VN", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}/>
    {stats ? <DashboardStatCards queue={stats[0]} cashier={stats[1]}/> : hasError("stats") ? <ErrorWidget message="Không thể tải số liệu tổng quan."/> : <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <WidgetSkeleton key={index} height="h-36"/>)}</div>}
    {timeline ? <TimelineAndActions data={timeline}/> : hasError("timeline") ? <ErrorWidget message="Không thể tải lịch hẹn theo giờ và danh sách cần xử lý."/> : <div className="grid grid-cols-1 gap-4 xl:grid-cols-12"><div className="xl:col-span-8"><WidgetSkeleton height="h-[490px]"/></div><div className="xl:col-span-4"><WidgetSkeleton height="h-[490px]"/></div></div>}
    {charts ? <DashboardCharts weekly={charts[0]} peak={charts[1]}/> : hasError("charts") ? <ErrorWidget message="Không thể tải biểu đồ tuần và giờ cao điểm."/> : <div className="grid grid-cols-1 gap-4 xl:grid-cols-2"><WidgetSkeleton height="h-80"/><WidgetSkeleton height="h-80"/></div>}
    {pending ? <DashboardInvoices invoices={pending.invoices} onPaid={invoiceId => setPending(current => current ? { invoices: current.invoices.filter(item => item.invoiceId !== invoiceId) } : current)}/> : hasError("invoices") ? <ErrorWidget message="Không thể tải hóa đơn chờ thanh toán."/> : <WidgetSkeleton height="h-72"/>}
  </div>;
}
