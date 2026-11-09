import { useEffect, useState } from "react";
import { getDoctorCharts, getDoctorStatCards, getDoctorTodayPatients, getDoctorUpcomingSessions } from "../../../api/dashboardApi";
import PageHeader from "../../../components/ui/PageHeader";
import type { DoctorServiceDistribution, DoctorTodayPatients, DoctorTodayStats, DoctorTreatmentSummary, DoctorUpcomingSessions, DoctorWeeklyStats } from "../../../types/dashboard";
import DashboardCharts from "./DashboardCharts";
import DashboardSchedulePanel from "./DashboardSchedulePanel";
import { ErrorWidget, WidgetSkeleton } from "./DashboardSkeleton";
import DashboardStatCards from "./DashboardStatCards";
import DashboardTaskTable from "./DashboardTaskTable";
import { POLLING_INTERVAL_MS } from "./dashboardUtils";

type StatData = [DoctorTodayStats, DoctorTreatmentSummary];
type ChartData = [DoctorWeeklyStats, DoctorServiceDistribution];
type Section = "stats" | "patients" | "charts" | "sessions";

export default function DoctorDashboardPage() {
  const [stats, setStats] = useState<StatData | null>(null);
  const [patients, setPatients] = useState<DoctorTodayPatients | null>(null);
  const [charts, setCharts] = useState<ChartData | null>(null);
  const [sessions, setSessions] = useState<DoctorUpcomingSessions | null>(null);
  const [errors, setErrors] = useState<Section[]>([]);

  useEffect(() => {
    let active = true;
    const fail = (section: Section) => active && setErrors(current => current.includes(section) ? current : [...current, section]);
    // Tải riêng danh sách bệnh nhân để polling không làm hiện lại skeleton của các widget khác.
    const loadPatients = (initial = false) => {
      getDoctorTodayPatients().then(data => {
        if (active) setPatients(data);
      }).catch(() => {
        if (initial) fail("patients");
      });
    };
    getDoctorStatCards().then(data => active && setStats(data)).catch(() => fail("stats"));
    getDoctorCharts().then(data => active && setCharts(data)).catch(() => fail("charts"));
    getDoctorUpcomingSessions().then(data => active && setSessions(data)).catch(() => fail("sessions"));
    loadPatients(true);
    const polling = window.setInterval(() => loadPatients(false), POLLING_INTERVAL_MS);
    return () => { active = false; window.clearInterval(polling); };
  }, []);

  const hasError = (section: Section) => errors.includes(section);
  return <div className="space-y-6 animate-fadeIn">
    <PageHeader breadcrumb={[{ label: "Bác sĩ" }]} title="Tổng quan công việc" subtitle={new Date().toLocaleDateString("vi-VN", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}/>

    {stats ? <DashboardStatCards stats={stats[0]} treatment={stats[1]}/> : hasError("stats") ? <ErrorWidget message="Không thể tải số liệu tổng quan. Vui lòng tải lại trang."/> : <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <WidgetSkeleton key={index} height="h-36"/>)}</div>}

    {patients ? <DashboardTaskTable patients={patients.patients}/> : hasError("patients") ? <ErrorWidget message="Không thể tải danh sách bệnh nhân hôm nay."/> : <WidgetSkeleton height="h-80"/>}

    {charts ? <DashboardCharts weekly={charts[0]} distribution={charts[1]}/> : hasError("charts") ? <ErrorWidget message="Không thể tải biểu đồ hiệu suất cá nhân."/> : <div className="grid grid-cols-1 gap-4 xl:grid-cols-2"><WidgetSkeleton height="h-80"/><WidgetSkeleton height="h-80"/></div>}

    {sessions ? <DashboardSchedulePanel data={sessions}/> : hasError("sessions") ? <ErrorWidget message="Không thể tải danh sách tái khám sắp tới."/> : <WidgetSkeleton height="h-64"/>}
  </div>;
}
