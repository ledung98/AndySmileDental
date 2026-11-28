// Phần dưới dashboard bệnh nhân v2: lời dặn bác sĩ, kế hoạch điều trị, hồ sơ trong tài khoản, lần khám gần đây.
import { Link } from "react-router-dom";
import type { PatientActivePlan, PatientLatestAdvice, PatientProfileSchedule, PatientRecentHistoryItem } from "../../../types/dashboard";
import { formatDoctorName } from "../../../utils/formatUtils";
import { formatCurrency, formatTime, percent, PLAN_TYPE_LABEL } from "./dashboardUtils";
import { dayMonth } from "./PatientTopPanels";

const RELATIONSHIP_LABEL: Record<number, string> = { 0: "Bản thân", 1: "Con", 2: "Bố/Mẹ", 3: "Vợ/Chồng", 4: "Khác" };
const WEEKDAY_SHORT = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

// Tiêu đề chung của các thẻ: tên, mô tả ngắn và liên kết xem thêm
function PanelHead({ id, title, sub, to, linkLabel }: { id: string; title: string; sub: string; to: string; linkLabel: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <div className="min-w-0">
        <h2 id={id} className="text-base font-medium text-neutral-900">{title}</h2>
        <p className="mt-1 text-[13px] text-neutral-500">{sub}</p>
      </div>
      <Link className="shrink-0 text-[13px] font-medium text-dental-700 hover:text-dental-800 dark:text-dental-300 dark:hover:text-dental-200" to={to}>{linkLabel}</Link>
    </div>
  );
}

// Lời dặn của bác sĩ ở phiếu khám gần nhất, kèm nhắc đặt lịch tái khám
export function PatientAdvicePanel({ advice }: { advice: PatientLatestAdvice | null }) {
  return (
    <article aria-labelledby="advice-title" className="card flex flex-col gap-4 p-5">
      {advice ? (
        <>
          <PanelHead id="advice-title" title="Lời dặn của bác sĩ" to={`/patient/medical-history/${advice.bookingId}`} linkLabel="Xem phiếu khám"
            sub={`Lần khám ${dayMonth(advice.workDate)} · ${formatDoctorName(advice.doctorName)} · ${advice.serviceName}`} />
          {advice.conclusion && (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">Kết luận</p>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-neutral-800">{advice.conclusion}</p>
            </div>
          )}
          {advice.followUpNote && (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">Dặn dò</p>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-neutral-800">{advice.followUpNote}</p>
            </div>
          )}
          {advice.reExaminationDate && (
            advice.reExaminationBooked ? (
              <p className="rounded-xl bg-green-50 px-3 py-2.5 text-[13px] font-medium text-green-700 dark:bg-green-900/30 dark:text-green-300">Bác sĩ hẹn tái khám ngày {dayMonth(advice.reExaminationDate)}, bạn đã có lịch.</p>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 px-3 py-2.5 dark:bg-amber-900/30">
                <span className="text-[13px] font-medium text-amber-800 dark:text-amber-300">Bác sĩ hẹn tái khám ngày {dayMonth(advice.reExaminationDate)}, chưa có lịch</span>
                <Link className="text-[13px] font-medium text-dental-700 hover:text-dental-800 dark:text-dental-300 dark:hover:text-dental-200" to="/booking">Đặt lịch tái khám</Link>
              </div>
            )
          )}
          {advice.patientName && <p className="text-xs text-neutral-500">Hồ sơ: {advice.patientName}</p>}
        </>
      ) : (
        <>
          <h2 id="advice-title" className="text-base font-medium text-neutral-900">Lời dặn của bác sĩ</h2>
          <p className="rounded-xl bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-500">Kết luận và dặn dò sẽ hiện ở đây sau lần khám đầu tiên.</p>
        </>
      )}
    </article>
  );
}

// Thanh tiến độ có nhãn và giá trị
function Progress({ label, value, pct, color }: { label: string; value: string; pct: number; color: string }) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between gap-3 text-[13px]">
        <span className="text-neutral-500">{label}</span>
        <span className="font-medium tabular-nums text-neutral-800">{value}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-neutral-100" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// Kế hoạch điều trị đang theo: tiến độ buổi và thanh toán, ngày tái khám tiếp theo
export function PatientPlansPanel({ plans }: { plans: PatientActivePlan[] }) {
  return (
    <article aria-labelledby="plan-title" className="card flex flex-col gap-4 p-5">
      <PanelHead id="plan-title" title="Kế hoạch điều trị" to="/patient/treatment-plans" linkLabel="Xem tất cả"
        sub={plans.length === 0 ? "Niềng răng, implant và điều trị nhiều buổi" : `${plans.length} kế hoạch đang theo`} />
      {plans.length === 0 ? (
        <p className="rounded-xl bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-500">Chưa có kế hoạch điều trị nào. Bác sĩ sẽ lập kế hoạch khi bạn cần điều trị nhiều buổi.</p>
      ) : plans.slice(0, 2).map(plan => (
        <Link key={plan.treatmentPlanId} to={`/patient/treatment-plans/${plan.treatmentPlanId}`}
          className="flex flex-col gap-3 rounded-2xl border border-neutral-200 p-4 transition-colors hover:border-dental-300">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-neutral-900">{plan.planTitle}</p>
              <p className="mt-0.5 text-[13px] text-neutral-500">{formatDoctorName(plan.doctorName)} · {plan.patientName}</p>
            </div>
            <span className="badge badge-info shrink-0">{PLAN_TYPE_LABEL[plan.planType] ?? "Điều trị"}</span>
          </div>
          <Progress label="Buổi điều trị" value={`${plan.completedSessions}/${plan.totalSessions} buổi`} pct={percent(plan.completedSessions, plan.totalSessions)} color="bg-dental-600" />
          <Progress label="Đã thanh toán" value={`${formatCurrency(plan.amountPaid)} / ${formatCurrency(plan.totalAmount)}`} pct={percent(plan.amountPaid, plan.totalAmount)} color="bg-green-600" />
          {plan.nextBookingDate && <p className="text-[13px] font-medium text-amber-800 dark:text-amber-300">Tái khám tiếp theo: {dayMonth(plan.nextBookingDate)}</p>}
        </Link>
      ))}
    </article>
  );
}

// Chữ viết tắt từ hai từ cuối của họ tên
const initials = (name: string) => name.trim().split(/\s+/).slice(-2).map(word => word[0]).join("").toUpperCase();

// Lịch sắp tới của từng hồ sơ trong tài khoản (bản thân và người thân)
export function PatientProfilesPanel({ profiles }: { profiles: PatientProfileSchedule[] }) {
  return (
    <article aria-labelledby="family-title" className="card flex flex-col gap-2 p-5">
      <PanelHead id="family-title" title="Hồ sơ trong tài khoản" sub="Lịch của từng người bạn quản lý" to="/patient/profiles" linkLabel="Quản lý hồ sơ" />
      <ul className="m-0 mt-1 flex list-none flex-col p-0">
        {profiles.map(profile => {
          const next = profile.nextWorkDate
            ? `${WEEKDAY_SHORT[new Date(`${profile.nextWorkDate}T00:00:00`).getDay()]} ${dayMonth(profile.nextWorkDate)} · ${formatTime(profile.nextStartTime ?? "")} · ${profile.nextServiceName ?? ""}`
            : profile.lastVisitDate ? `Lần khám gần nhất ${dayMonth(profile.lastVisitDate)}` : "Chưa khám lần nào";
          const chip = profile.nextBookingStatus === 1 ? { text: "Đã xác nhận", cls: "badge badge-info" }
            : profile.nextBookingStatus === 0 ? { text: "Chờ xác nhận", cls: "badge badge-warning" }
            : { text: "Chưa có lịch", cls: "badge badge-neutral" };
          return (
            <li key={profile.patientProfileId} className="flex items-center gap-3 border-t border-neutral-100 py-2.5">
              <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-dental-50 text-[13px] font-semibold text-dental-700 dark:bg-dental-900/40 dark:text-dental-200">{initials(profile.fullName)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-neutral-900">
                  {profile.fullName} <span className="font-normal text-neutral-500">· {profile.self ? "Bản thân" : RELATIONSHIP_LABEL[profile.relationshipType ?? 4] ?? "Khác"}</span>
                </span>
                <span className="block truncate text-[13px] tabular-nums text-neutral-500">{next}</span>
              </span>
              <span className={`${chip.cls} shrink-0`}>{chip.text}</span>
            </li>
          );
        })}
      </ul>
    </article>
  );
}

// Ba lần khám xong gần nhất
export function PatientHistoryPanel({ bookings, completedVisits }: { bookings: PatientRecentHistoryItem[]; completedVisits: number }) {
  return (
    <article aria-labelledby="history-title" className="card flex flex-col gap-2 p-5">
      <PanelHead id="history-title" title="Lần khám gần đây" to="/patient/medical-history" linkLabel="Xem lịch sử"
        sub={completedVisits > 0 ? `${Math.min(bookings.length, completedVisits)} lần gần nhất · tổng cộng ${completedVisits} lần` : "Các lần khám xong sẽ lưu ở đây"} />
      {bookings.length === 0 ? (
        <p className="rounded-xl bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-500">Chưa có lần khám nào hoàn thành.</p>
      ) : (
        <ul className="m-0 mt-1 flex list-none flex-col p-0">
          {bookings.map(item => (
            <li key={item.bookingId} className="border-t border-neutral-100">
              <Link to={`/patient/medical-history/${item.bookingId}`} className="grid grid-cols-[52px_minmax(0,1fr)] items-center gap-3 rounded-lg py-2.5 hover:bg-neutral-50">
                <span className="text-[13px] font-medium tabular-nums text-neutral-600">{dayMonth(item.workDate)}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-neutral-900">{item.serviceName}</span>
                  <span className="block truncate text-[13px] text-neutral-500">{formatDoctorName(item.doctorName)} · {item.patientName}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
