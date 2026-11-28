// Trang Tổng quan bệnh nhân v2: việc cần làm, lịch hẹn tiếp theo, lời dặn bác sĩ, kế hoạch điều trị và hồ sơ gia đình.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getPatientActivePlans, getPatientDashboardInsights, getPatientDashboardSummary, getPatientRecentHistory } from "../../../api/dashboardApi";
import type { PatientActivePlans, PatientDashboardInsights, PatientNextBookingSummary, PatientRecentHistory, PatientUnratedVisit } from "../../../types/dashboard";
import { DashboardError, DashboardSkeleton } from "./DashboardSkeleton";
import { PatientTodoStrip, PatientVisitHero } from "./PatientTopPanels";
import { PatientAdvicePanel, PatientHistoryPanel, PatientPlansPanel, PatientProfilesPanel } from "./PatientInfoPanels";
import RatingModal from "./RatingModal";
import { formatTime } from "./dashboardUtils";

type Section = "summary" | "plans" | "history" | "insights";

export default function PatientDashboardPage() {
  const [summary, setSummary] = useState<PatientNextBookingSummary | null>(null);
  const [plans, setPlans] = useState<PatientActivePlans | null>(null);
  const [history, setHistory] = useState<PatientRecentHistory | null>(null);
  const [insights, setInsights] = useState<PatientDashboardInsights | null>(null);
  const [errors, setErrors] = useState<Section[]>([]);
  const [rating, setRating] = useState<PatientUnratedVisit | null>(null);

  const fail = (section: Section) => setErrors(current => current.includes(section) ? current : [...current, section]);

  const loadInsights = useCallback(() => {
    getPatientDashboardInsights().then(setInsights).catch(() => fail("insights"));
  }, []);

  useEffect(() => {
    let active = true;
    // Các khu vực tải song song và hiển thị độc lập để trang có dữ liệu sớm nhất
    getPatientDashboardSummary().then(data => active && setSummary(data)).catch(() => active && fail("summary"));
    getPatientActivePlans().then(data => active && setPlans(data)).catch(() => active && fail("plans"));
    getPatientRecentHistory().then(data => active && setHistory(data)).catch(() => active && fail("history"));
    getPatientDashboardInsights().then(data => active && setInsights(data)).catch(() => active && fail("insights"));
    return () => { active = false; };
  }, []);

  const hasError = (section: Section) => errors.includes(section);
  const current = insights?.currentVisits[0] ?? null;
  const self = insights?.profiles.find(profile => profile.self) ?? insights?.profiles[0];
  const firstName = self?.fullName.trim().split(/\s+/).pop();
  const next = summary?.nextBooking;
  const days = summary?.daysUntilNextBooking;
  // Lời chào kèm tình trạng quan trọng nhất của hôm nay
  const status = current ? ", bạn đang ở phòng khám"
    : next && days === 0 ? `, hôm nay bạn có lịch khám lúc ${formatTime(next.startTime)}`
    : next && days === 1 ? ", ngày mai bạn có lịch khám"
    : next && days !== null && days !== undefined ? `, lịch khám tiếp theo còn ${days} ngày`
    : "";

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 animate-fadeIn sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-neutral-500">
            {new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" })}
          </p>
          <h1 className="mt-1 text-2xl font-medium tracking-tight text-neutral-900">
            {firstName ? `Chào ${firstName}` : "Tổng quan"}{summary && insights ? status : ""}
          </h1>
        </div>
        <Link className="btn btn-primary" to="/booking">Đặt lịch mới</Link>
      </header>

      {insights && <PatientTodoStrip payments={insights.pendingPayments} unrated={insights.unratedVisits} onRate={setRating} />}

      {summary && (insights || hasError("insights"))
        ? <PatientVisitHero summary={summary} current={current} />
        : hasError("summary") ? <DashboardError message="Không thể tải lịch hẹn. Vui lòng tải lại trang." /> : <DashboardSkeleton className="h-56" />}

      <section className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        {insights ? <PatientAdvicePanel advice={insights.latestAdvice} /> : hasError("insights") ? <DashboardError message="Không thể tải lời dặn của bác sĩ." /> : <DashboardSkeleton className="h-64" />}
        {plans ? <PatientPlansPanel plans={plans.plans} /> : hasError("plans") ? <DashboardError message="Không thể tải kế hoạch điều trị." /> : <DashboardSkeleton className="h-64" />}
      </section>

      <section className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        {insights ? <PatientProfilesPanel profiles={insights.profiles} /> : hasError("insights") ? <DashboardError message="Không thể tải hồ sơ trong tài khoản." /> : <DashboardSkeleton className="h-64" />}
        {history ? <PatientHistoryPanel bookings={history.bookings} completedVisits={summary?.completedVisits ?? history.bookings.length} /> : hasError("history") ? <DashboardError message="Không thể tải lịch sử khám." /> : <DashboardSkeleton className="h-64" />}
      </section>

      {rating && <RatingModal visit={rating} onClose={() => setRating(null)} onRated={() => { setRating(null); loadInsights(); }} />}
    </div>
  );
}
