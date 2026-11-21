import { useCallback, useEffect, useRef, useState } from "react";
import { getDoctorCharts, getDoctorStatCards, getDoctorTodayPatients, getDoctorUpcomingSessions } from "../../../api/dashboardApi";
import PageHeader from "../../../components/ui/PageHeader";
import type { DoctorServiceDistribution, DoctorTodayPatients, DoctorTodayStats, DoctorTreatmentSummary, DoctorUpcomingSessions, DoctorWeeklyStats } from "../../../types/dashboard";
import DashboardCharts from "./DashboardCharts";
import DashboardSchedulePanel from "./DashboardSchedulePanel";
import { ErrorWidget, WidgetSkeleton } from "./DashboardSkeleton";
import DashboardStatCards from "./DashboardStatCards";
import DashboardTaskTable from "./DashboardTaskTable";
import { POLLING_INTERVAL_MS } from "./dashboardUtils";
import { useSseStream } from "../../../hooks/useSseStream";

type StatData = [DoctorTodayStats, DoctorTreatmentSummary];
type ChartData = [DoctorWeeklyStats, DoctorServiceDistribution];
type Section = "stats" | "patients" | "charts" | "sessions";

export default function DoctorDashboardPage() {
  const [stats, setStats] = useState<StatData | null>(null);
  const [patients, setPatients] = useState<DoctorTodayPatients | null>(null);
  const [charts, setCharts] = useState<ChartData | null>(null);
  const [sessions, setSessions] = useState<DoctorUpcomingSessions | null>(null);
  const [errors, setErrors] = useState<Section[]>([]);
  const patientsRequestVersion = useRef(0);

  // Đọc lại bệnh nhân hôm nay khi Booking đổi và bỏ response của request cũ.
  const loadPatients = useCallback((initial = false) => {
    const version = ++patientsRequestVersion.current;
    getDoctorTodayPatients().then(data => {
      if (version === patientsRequestVersion.current) {
        setPatients(data);
        setErrors(current => current.filter(section => section !== "patients"));
      }
    }).catch(() => {
      if (initial && version === patientsRequestVersion.current) {
        setErrors(current => current.includes("patients") ? current : [...current, "patients"]);
      }
    });
  }, []);

  useEffect(() => {
    let active = true;
    const fail = (section: Section) => active && setErrors(current => current.includes(section) ? current : [...current, section]);
    getDoctorStatCards().then(data => active && setStats(data)).catch(() => fail("stats"));
    getDoctorCharts().then(data => active && setCharts(data)).catch(() => fail("charts"));
    getDoctorUpcomingSessions().then(data => active && setSessions(data)).catch(() => fail("sessions"));
    loadPatients(true);
    const refreshOnVisible = () => {
      if (document.visibilityState === "visible") loadPatients(false);
    };
    const polling = window.setInterval(() => loadPatients(false), POLLING_INTERVAL_MS);
    document.addEventListener("visibilitychange", refreshOnVisible);
    return () => {
      active = false;
      patientsRequestVersion.current++;
      window.clearInterval(polling);
      document.removeEventListener("visibilitychange", refreshOnVisible);
    };
  }, [loadPatients]);

  // Event sau commit và reconnect yêu cầu đọc lại API của chính bác sĩ.
  useSseStream({
    onEvent: (event) => {
      if (event.type !== "AVAILABILITY_SIGNAL_CHANGED") loadPatients(false);
    },
    onFirstOpen: () => { loadPatients(false); },
    onReconnect: () => { loadPatients(false); },
  });

  const hasError = (section: Section) => errors.includes(section);
  return <div className="space-y-6 animate-fadeIn">
    <PageHeader breadcrumb={[{ label: "Bác sĩ" }]} title="Tổng quan công việc" subtitle={new Date().toLocaleDateString("vi-VN", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}/>

    {stats ? <DashboardStatCards stats={stats[0]} treatment={stats[1]}/> : hasError("stats") ? <ErrorWidget message="Không thể tải số liệu tổng quan. Vui lòng tải lại trang."/> : <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <WidgetSkeleton key={index} height="h-36"/>)}</div>}

    {patients ? <DashboardTaskTable patients={patients.patients}/> : hasError("patients") ? <ErrorWidget message="Không thể tải danh sách bệnh nhân hôm nay."/> : <WidgetSkeleton height="h-80"/>}

    {charts ? <DashboardCharts weekly={charts[0]} distribution={charts[1]}/> : hasError("charts") ? <ErrorWidget message="Không thể tải biểu đồ hiệu suất cá nhân."/> : <div className="grid grid-cols-1 gap-4 xl:grid-cols-2"><WidgetSkeleton height="h-80"/><WidgetSkeleton height="h-80"/></div>}

    {sessions ? <DashboardSchedulePanel data={sessions}/> : hasError("sessions") ? <ErrorWidget message="Không thể tải danh sách tái khám sắp tới."/> : <WidgetSkeleton height="h-64"/>}
  </div>;
}
