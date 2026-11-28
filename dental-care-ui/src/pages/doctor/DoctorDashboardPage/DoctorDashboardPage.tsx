// Trang Tổng quan bác sĩ bản v2: chỉ hiển thị thông tin trong ngày và hiệu suất cá nhân.
// Tiếp nhận, khám và lưu phiếu nằm ở trang Hàng đợi hôm nay.
import { useCallback, useEffect, useRef, useState } from "react";
import { getDoctorCharts, getDoctorInsights, getDoctorStatCards, getDoctorTodayPatients, getDoctorUpcomingSessions } from "../../../api/dashboardApi";
import { getDoctorQueue } from "../../../api/queueApi";
import { getMyDoctorProfile } from "../../../api/doctorApi";
import type { DoctorInsights, DoctorTodayPatients, DoctorTodayStats, DoctorTreatmentSummary, DoctorUpcomingSessions, DoctorWeeklyStats } from "../../../types/dashboard";
import type { QueueEntrySummary } from "../../../types/queue";
import { useSseStream } from "../../../hooks/useSseStream";
import { formatDoctorName } from "../../../utils/formatUtils";
import { ErrorWidget, WidgetSkeleton } from "./DashboardSkeleton";
import { POLLING_INTERVAL_MS, todayIso } from "./dashboardUtils";
import { DoctorFocusPanel, DoctorLiveTiles, DoctorQueueList } from "./DoctorTodayPanels";
import { DoctorDayTimeline, DoctorPendingWorkPanel, DoctorPerformancePanel, DoctorPlansPanel } from "./DoctorInsightPanels";

type Section = "stats" | "patients" | "queue" | "insights" | "charts" | "sessions";

export default function DoctorDashboardPage() {
  const [stats, setStats] = useState<[DoctorTodayStats, DoctorTreatmentSummary] | null>(null);
  const [patients, setPatients] = useState<DoctorTodayPatients | null>(null);
  const [queue, setQueue] = useState<QueueEntrySummary[] | null>(null);
  const [insights, setInsights] = useState<DoctorInsights | null>(null);
  const [weekly, setWeekly] = useState<DoctorWeeklyStats | null>(null);
  const [sessions, setSessions] = useState<DoctorUpcomingSessions | null>(null);
  const [doctorName, setDoctorName] = useState<string | null>(null);
  const [errors, setErrors] = useState<Section[]>([]);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const activeRef = useRef(true);

  const setError = (section: Section, failed: boolean) => {
    if (!activeRef.current) return;
    setErrors(current => failed ? (current.includes(section) ? current : [...current, section]) : current.filter(item => item !== section));
  };

  // Dữ liệu thay đổi trong ngày: bệnh nhân hôm nay, hàng chờ, khung giờ và việc còn dở; giữ dữ liệu cũ khi lỗi
  const loadRealtime = useCallback(() => {
    getDoctorTodayPatients().then(data => { if (activeRef.current) { setPatients(data); setError("patients", false); setUpdatedAt(new Date()); } }).catch(() => setError("patients", true));
    getDoctorQueue(todayIso()).then(response => { if (activeRef.current) { setQueue(response.data.data.entries); setError("queue", false); } }).catch(() => setError("queue", true));
    getDoctorInsights().then(data => { if (activeRef.current) { setInsights(data); setError("insights", false); } }).catch(() => setError("insights", true));
  }, []);

  useEffect(() => {
    activeRef.current = true;
    loadRealtime();
    getDoctorStatCards().then(data => { if (activeRef.current) setStats(data); }).catch(() => setError("stats", true));
    getDoctorCharts(4).then(data => { if (activeRef.current) setWeekly(data[0]); }).catch(() => setError("charts", true));
    getDoctorUpcomingSessions(14, 6).then(data => { if (activeRef.current) setSessions(data); }).catch(() => setError("sessions", true));
    getMyDoctorProfile().then(response => { if (activeRef.current) setDoctorName(response.data.data?.fullName ?? null); }).catch(() => undefined);
    const refreshOnVisible = () => { if (document.visibilityState === "visible") loadRealtime(); };
    const polling = window.setInterval(loadRealtime, POLLING_INTERVAL_MS);
    document.addEventListener("visibilitychange", refreshOnVisible);
    return () => {
      activeRef.current = false;
      window.clearInterval(polling);
      document.removeEventListener("visibilitychange", refreshOnVisible);
    };
  }, [loadRealtime]);

  // Lịch hoặc hàng chờ đổi thì đọc lại phần dữ liệu trong ngày
  useSseStream({
    onEvent: (event) => { if (event.type !== "AVAILABILITY_SIGNAL_CHANGED") loadRealtime(); },
    onFirstOpen: () => { loadRealtime(); },
    onReconnect: () => { loadRealtime(); },
  });

  const hasError = (section: Section) => errors.includes(section);
  const todayPatients = patients?.patients ?? [];
  const activeCount = todayPatients.filter(patient => patient.bookingStatus !== 6).length;

  return (
    <div className="space-y-5 animate-fadeIn">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-neutral-500">
            {new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" })}
            {updatedAt && <span className="text-green-700"> · cập nhật {updatedAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}, tự làm mới 30 giây/lần</span>}
          </p>
          <h1 className="mt-1 text-2xl font-medium tracking-tight text-neutral-900">
            {doctorName ? `Chào ${formatDoctorName(doctorName)}` : "Tổng quan công việc"}
            {patients && `, hôm nay có ${activeCount} bệnh nhân`}
          </h1>
        </div>
        <p className="text-[13px] text-neutral-500">Trang này chỉ để theo dõi. Tiếp nhận và khám ở Hàng đợi hôm nay.</p>
      </header>

      {patients && queue && stats
        ? <DoctorLiveTiles patients={todayPatients} queue={queue} stats={stats[0]} treatment={stats[1]} />
        : hasError("patients") || hasError("stats")
          ? <ErrorWidget message="Không thể tải số liệu hôm nay. Trang sẽ tự thử lại sau 30 giây." />
          : <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">{Array.from({ length: 5 }, (_, index) => <WidgetSkeleton key={index} height="h-28" />)}</div>}

      <section className="flex flex-wrap items-start gap-4">
        {patients ? <DoctorFocusPanel patients={todayPatients} /> : <div className="min-w-0 flex-[999_1_560px]">{hasError("patients") ? <ErrorWidget message="Không thể tải danh sách bệnh nhân hôm nay." /> : <WidgetSkeleton height="h-96" />}</div>}
        {queue ? <DoctorQueueList queue={queue} /> : <div className="min-w-0 flex-[1_1_320px]">{hasError("queue") ? <ErrorWidget message="Không thể tải hàng chờ." /> : <WidgetSkeleton height="h-96" />}</div>}
      </section>

      {insights && patients
        ? <DoctorDayTimeline slots={insights.slots} patients={todayPatients} />
        : hasError("insights") ? <ErrorWidget message="Không thể tải lịch theo khung giờ." /> : <WidgetSkeleton height="h-40" />}

      <section className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        {stats && sessions ? <DoctorPlansPanel summary={stats[1]} sessions={sessions} /> : hasError("sessions") ? <ErrorWidget message="Không thể tải tái khám sắp tới." /> : <WidgetSkeleton height="h-72" />}
        {insights ? <DoctorPendingWorkPanel items={insights.pendingWork} /> : hasError("insights") ? <ErrorWidget message="Không thể tải việc còn dở." /> : <WidgetSkeleton height="h-72" />}
      </section>

      {weekly && stats
        ? <DoctorPerformancePanel weekly={weekly} stats={stats[0]} insights={insights} />
        : hasError("charts") ? <ErrorWidget message="Không thể tải hiệu suất cá nhân." /> : <WidgetSkeleton height="h-72" />}
    </div>
  );
}
