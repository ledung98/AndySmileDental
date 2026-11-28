// Phần dưới trang Tổng quan bác sĩ: lịch theo khung giờ, điều trị dài hạn, việc còn dở và hiệu suất cá nhân.
// Chỉ hiển thị thông tin, không có nút thao tác.
import type { DoctorDaySlot, DoctorInsights, DoctorPendingWork, DoctorTodayPatient, DoctorTodayStats, DoctorTreatmentSummary, DoctorUpcomingSessions, DoctorWeeklyStats } from "../../../types/dashboard";
import { fmtTime, formatCurrency, PLAN_TYPE_LABEL } from "./dashboardUtils";

type SlotState = "done" | "now" | "booked" | "miss" | "free";

// Màu ô theo trạng thái, kèm nhãn chữ để không truyền nghĩa chỉ bằng màu
const SLOT_STYLE: Record<SlotState, { className: string; label: string }> = {
  done: { className: "bg-dental-600", label: "Đã khám" },
  now: { className: "bg-dental-800 outline-2 outline-offset-2 outline-dental-800", label: "Đang khám" },
  booked: { className: "bg-dental-200", label: "Đã đặt" },
  miss: { className: "bg-[#E07320]", label: "Không đến" },
  free: { className: "border border-neutral-200 bg-neutral-100", label: "Trống" },
};

// Trạng thái một khung giờ, ưu tiên ca đang khám, rồi không đến, đã khám, đã đặt
const slotState = (slot: DoctorDaySlot, patients: DoctorTodayPatient[]): SlotState => {
  const inSlot = patients.filter(patient => patient.startTime === slot.startTime);
  if (inSlot.some(patient => patient.bookingStatus === 3)) return "now";
  if (inSlot.some(patient => patient.bookingStatus === 1 || patient.bookingStatus === 2)) return "booked";
  if (inSlot.some(patient => patient.bookingStatus === 4 || patient.bookingStatus === 7)) return "done";
  if (inSlot.some(patient => patient.bookingStatus === 6)) return "miss";
  return slot.currentSlots > 0 ? "booked" : "free";
};

// Số phút của chuỗi giờ "HH:mm:ss"
const toMinutes = (time: string) => { const [hour, minute] = time.split(":").map(Number); return hour * 60 + minute; };

// Dòng thời gian khung 30 phút trong ngày, có khoảng nghỉ giữa các ca
export function DoctorDayTimeline({ slots, patients }: { slots: DoctorDaySlot[]; patients: DoctorTodayPatient[] }) {
  const items: ({ kind: "slot"; slot: DoctorDaySlot; state: SlotState } | { kind: "gap"; label: string })[] = [];
  slots.forEach((slot, index) => {
    const previous = slots[index - 1];
    if (previous && toMinutes(slot.startTime) - toMinutes(previous.endTime) >= 30) {
      items.push({ kind: "gap", label: `Nghỉ ${fmtTime(previous.endTime)} đến ${fmtTime(slot.startTime)}` });
    }
    items.push({ kind: "slot", slot, state: slotState(slot, patients) });
  });
  const counts = items.reduce<Record<SlotState, number>>((acc, item) => { if (item.kind === "slot") acc[item.state] += 1; return acc; }, { done: 0, now: 0, booked: 0, miss: 0, free: 0 });

  return (
    <article aria-labelledby="day-title" className="card flex flex-col gap-4 p-5 md:p-6">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h2 id="day-title" className="text-base font-medium text-neutral-900">Lịch của tôi hôm nay</h2>
          <p className="mt-1 text-[13px] text-neutral-500">Mỗi ô là một khung giờ đã được duyệt</p>
        </div>
        <ul className="m-0 flex list-none flex-wrap items-center gap-3.5 p-0 text-[13px] text-neutral-600">
          {(Object.keys(SLOT_STYLE) as SlotState[]).map(state => (
            <li key={state} className="flex items-center gap-1.5">
              <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-[3px] ${SLOT_STYLE[state].className}`} />
              {SLOT_STYLE[state].label} ({counts[state]})
            </li>
          ))}
        </ul>
      </div>
      {slots.length === 0 ? (
        <p className="rounded-xl bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-500">Hôm nay bạn chưa có khung giờ làm việc nào được duyệt.</p>
      ) : (
        <div className="overflow-x-auto">
          <ul className="m-0 flex min-w-max list-none items-start gap-1.5 p-0">
            {items.map((item, index) => item.kind === "gap" ? (
              <li key={`gap-${index}`} className="flex h-10 items-center rounded-lg border border-dashed border-neutral-200 px-3 text-xs text-neutral-500">{item.label}</li>
            ) : (
              <li key={item.slot.startTime} className="flex w-14 flex-col items-stretch gap-1.5" aria-label={`${fmtTime(item.slot.startTime)}: ${SLOT_STYLE[item.state].label}`}>
                <span className={`h-10 rounded-lg ${SLOT_STYLE[item.state].className}`} />
                <span className="text-center text-[11px] tabular-nums text-neutral-500">{fmtTime(item.slot.startTime)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}

// Bệnh nhân điều trị dài hạn: số kế hoạch đang theo và các buổi tái khám sắp tới kèm tiến độ
export function DoctorPlansPanel({ summary, sessions }: { summary: DoctorTreatmentSummary; sessions: DoctorUpcomingSessions }) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return (
    <article aria-labelledby="plans-title" className="card flex flex-col gap-3.5 p-5 md:p-6">
      <div>
        <h2 id="plans-title" className="text-base font-medium text-neutral-900">Bệnh nhân điều trị dài hạn</h2>
        <p className="mt-1 text-[13px] text-neutral-500">{summary.activeTreatmentPlans} kế hoạch đang theo · {summary.followUpsDueWithinSevenDays} buổi tái khám trong 7 ngày tới</p>
      </div>
      {sessions.sessions.length === 0 ? (
        <p className="rounded-xl bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-500">Chưa có buổi tái khám nào được lên lịch trong 14 ngày tới.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
          {sessions.sessions.map(session => {
            const date = new Date(`${session.scheduledDate}T00:00:00`);
            const days = Math.round((date.getTime() - today.getTime()) / 86_400_000);
            const percent = session.totalSessions > 0 ? Math.min(100, Math.round(((session.sessionOrder - 1) / session.totalSessions) * 100)) : 0;
            const when = days === 0 ? `Tái khám hôm nay ${fmtTime(session.startTime)}` : days === 1 ? `Tái khám ngày mai ${fmtTime(session.startTime)}` : `Tái khám ${date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })} · ${fmtTime(session.startTime)}`;
            return (
              <li key={`${session.treatmentPlanId}-${session.sessionOrder}`} className="flex flex-col gap-1.5">
                <span className="flex justify-between gap-2.5 text-sm">
                  <span className="min-w-0 truncate"><span className="font-medium text-neutral-900">{session.patientName}</span><span className="text-neutral-500"> · {PLAN_TYPE_LABEL[session.planType] ?? "Khác"}</span></span>
                  <span className="shrink-0 tabular-nums text-neutral-600">buổi {session.sessionOrder}/{session.totalSessions}</span>
                </span>
                <span className="block h-1.5 rounded-full bg-neutral-100" role="progressbar" aria-valuemin={0} aria-valuemax={session.totalSessions} aria-valuenow={session.sessionOrder - 1} aria-label={`Tiến độ ${session.patientName}`}>
                  <span className="block h-1.5 rounded-full bg-dental-700" style={{ width: `${percent}%` }} />
                </span>
                <span className={`text-xs ${days <= 1 ? "font-medium text-green-700" : "text-neutral-500"}`}>{when}</span>
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}

const WORK_LABEL: Record<DoctorPendingWork["type"], { chip: string; className: string; title: (name: string) => string }> = {
  DRAFT_RECORD: { chip: "Hồ sơ", className: "badge badge-warning", title: name => `Phiếu khám của ${name} chưa có kết luận` },
  DRAFT_SERVICE_ORDER: { chip: "Chỉ định", className: "badge badge-info", title: name => `Phiếu chỉ định của ${name} chưa gửi quầy` },
  PAID_NOT_COMPLETED: { chip: "Hoàn tất", className: "badge badge-danger", title: name => `Ca của ${name} đã thu tiền nhưng chưa bấm Hoàn thành` },
};

// Việc còn dở trong 7 ngày gần nhất
export function DoctorPendingWorkPanel({ items }: { items: DoctorPendingWork[] }) {
  return (
    <article aria-labelledby="pending-title" className="card flex flex-col gap-3 p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h2 id="pending-title" className="text-base font-medium text-neutral-900">Việc còn dở</h2>
          <p className="mt-1 text-[13px] text-neutral-500">Ca đã khám nhưng hồ sơ hoặc phiếu chỉ định chưa xong, 7 ngày gần nhất</p>
        </div>
        <span className="text-[13px] tabular-nums text-neutral-500">{items.length} việc</span>
      </div>
      {items.length === 0 ? (
        <div className="rounded-xl bg-neutral-50 px-4 py-8 text-center">
          <p className="text-sm font-medium text-neutral-800">Không có việc tồn đọng</p>
          <p className="mt-1 text-xs text-neutral-500">Hồ sơ, phiếu chỉ định và ca khám đều đã hoàn tất.</p>
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {items.map(item => (
            <li key={`${item.type}-${item.bookingId}`} className="flex items-start gap-2.5 rounded-xl bg-neutral-50 p-3.5">
              <span className={`${WORK_LABEL[item.type].className} shrink-0`}>{WORK_LABEL[item.type].chip}</span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-medium text-neutral-900">{WORK_LABEL[item.type].title(item.patientName)}</span>
                <span className="text-xs text-neutral-500">{item.bookingCode}{item.occurredAt ? ` · cập nhật ${new Date(item.occurredAt).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}` : ""}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-neutral-500">Xử lý tại trang Hàng đợi hôm nay hoặc chi tiết buổi khám.</p>
    </article>
  );
}

interface PerformanceProps { weekly: DoctorWeeklyStats; stats: DoctorTodayStats; insights: DoctorInsights | null }

// Hiệu suất cá nhân: cột 4 tuần (hoàn thành, huỷ hoặc không đến) và bốn chỉ số tháng
export function DoctorPerformancePanel({ weekly, stats, insights }: PerformanceProps) {
  const max = Math.max(1, ...weekly.data.map(week => Math.max(week.done, week.cancelledOrNoShow)));
  const revenueDiff = stats.contributedRevenueLastMonth === 0 ? null : Math.round(((stats.contributedRevenueThisMonth - stats.contributedRevenueLastMonth) / stats.contributedRevenueLastMonth) * 100);
  const kpis = [
    { label: "Đánh giá trung bình", value: insights?.averageRating != null ? insights.averageRating.toLocaleString("vi-VN", { maximumFractionDigits: 1 }) : "Chưa có", sub: `${insights?.ratingCount ?? 0} lượt tháng này` },
    { label: "Doanh thu đóng góp", value: formatCurrency(stats.contributedRevenueThisMonth), sub: revenueDiff === null ? "tháng trước chưa có doanh thu" : `${revenueDiff >= 0 ? "+" : ""}${revenueDiff}% so với tháng trước` },
    { label: "Tỉ lệ không đến", value: insights ? `${insights.noShowRate.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%` : "...", sub: "trên lịch đã chốt tháng này" },
    { label: "Thời gian khám trung bình", value: insights?.averageExamMinutes != null ? `${Math.round(insights.averageExamMinutes)} phút` : "Chưa có", sub: "mỗi ca hoàn thành tháng này" },
  ];

  return (
    <article aria-labelledby="perf-title" className="card flex flex-wrap gap-7 p-5 md:p-6">
      <div className="flex min-w-0 flex-[999_1_480px] flex-col gap-3.5">
        <div className="flex flex-wrap justify-between gap-3">
          <div>
            <h2 id="perf-title" className="text-base font-medium text-neutral-900">Ca khám {weekly.weeks} tuần gần nhất</h2>
            <p className="mt-1 text-[13px] text-neutral-500">Hoàn thành so với huỷ hoặc không đến</p>
          </div>
          <ul className="m-0 flex list-none items-center gap-3.5 p-0 text-[13px] text-neutral-600">
            <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px] bg-dental-600" />Hoàn thành</li>
            <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px] bg-[#E07320]" />Huỷ hoặc không đến</li>
          </ul>
        </div>
        {weekly.data.length === 0 ? (
          <p className="rounded-xl bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-500">Chưa có ca khám trong {weekly.weeks} tuần qua.</p>
        ) : (
          <ul className="m-0 grid list-none items-end gap-4 border-b border-neutral-200 p-0" style={{ gridTemplateColumns: `repeat(${weekly.data.length}, minmax(0, 1fr))` }}>
            {weekly.data.map(week => (
              <li key={week.startDate} className="flex flex-col items-center gap-1.5" aria-label={`Tuần từ ${week.startDate}: ${week.done} hoàn thành, ${week.cancelledOrNoShow} huỷ hoặc không đến`}>
                <span className="text-xs font-medium tabular-nums text-neutral-800">{week.done} · {week.cancelledOrNoShow}</span>
                <span className="flex h-32 w-full items-end justify-center gap-1">
                  <span className="w-1/3 max-w-10 rounded-t bg-dental-600" style={{ height: `${Math.max(2, (week.done / max) * 100)}%` }} />
                  <span className="w-1/3 max-w-10 rounded-t bg-[#E07320]" style={{ height: `${Math.max(2, (week.cancelledOrNoShow / max) * 100)}%` }} />
                </span>
                <span className="pb-1.5 text-xs tabular-nums text-neutral-500">{new Date(`${week.startDate}T00:00:00`).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="grid flex-[1_1_260px] grid-cols-2 content-start gap-3">
        {kpis.map(kpi => (
          <div key={kpi.label} className="flex flex-col gap-1 rounded-xl bg-neutral-50 p-3.5">
            <span className="text-xs font-medium text-neutral-500">{kpi.label}</span>
            <span className="text-xl font-medium tabular-nums text-neutral-900">{kpi.value}</span>
            <span className="text-xs text-neutral-600">{kpi.sub}</span>
          </div>
        ))}
      </div>
    </article>
  );
}

