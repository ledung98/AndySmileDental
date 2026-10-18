import {
  CheckCircle2,
  CircleDot,
  CreditCard,
  CalendarDays,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useState } from "react";
import type {
  TreatmentPlanResponse,
  TreatmentSessionResponse,
  PaymentScheduleResponse,
} from "../../../types/treatmentPlan";

const fmtDate = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("vi-VN");
};

const fmtMoney = (amount: number): string =>
  amount.toLocaleString("vi-VN") + "đ";

function getPlanStatusBadge(status: number): { label: string; cls: string } {
  switch (status) {
    case 0: return { label: "Đang điều trị", cls: "badge badge-success" };
    case 1: return { label: "Hoàn thành",    cls: "badge" };
    case 2: return { label: "Đã huỷ",        cls: "badge badge-danger" };
    case 3: return { label: "Tạm dừng",      cls: "badge badge-warning" };
    default: return { label: "Không rõ",     cls: "badge" };
  }
}

function getPlanTypeLabel(type: number): string {
  switch (type) {
    case 0: return "Niềng răng";
    case 1: return "Implant";
    default: return "Khác";
  }
}

function getPaymentStatusBadge(status: number): { label: string; cls: string } {
  switch (status) {
    case 0: return { label: "Chờ thanh toán", cls: "badge badge-warning" };
    case 1: return { label: "Đã thanh toán",  cls: "badge badge-success" };
    case 2: return { label: "Quá hạn",        cls: "badge badge-danger" };
    default: return { label: "Không rõ",      cls: "badge" };
  }
}

// Timeline các buổi khám: xanh = DONE, vàng = đã có lịch, xám = chưa lên lịch
function SessionTimeline({ sessions }: { sessions: TreatmentSessionResponse[] }) {
  return (
    <div className="space-y-2 mt-3">
      {sessions.map((s, idx) => {
        const isDone      = s.status === 1;
        const isScheduled = s.status === 0 && !!s.scheduledBookingId;

        let iconCls   = "text-neutral-300";
        let labelCls  = "text-neutral-400";
        let borderCls = "border-neutral-200";

        if (isDone) {
          iconCls   = "text-teal-500";
          labelCls  = "text-neutral-700";
          borderCls = "border-teal-200";
        } else if (isScheduled) {
          iconCls   = "text-amber-400";
          labelCls  = "text-neutral-600";
          borderCls = "border-amber-200";
        }

        return (
          <div
            key={s.treatmentSessionId}
            className={["flex items-start gap-3 px-3 py-2 rounded-xl border", borderCls].join(" ")}
          >
            <div className="shrink-0 mt-0.5">
              {isDone
                ? <CheckCircle2 size={15} className={iconCls} />
                : <CircleDot    size={15} className={iconCls} />
              }
            </div>
            <div className="flex-1 min-w-0">
              <p className={["text-xs font-medium", labelCls].join(" ")}>
                Buổi {idx + 1}: {s.sessionLabel}
              </p>
              {s.plannedDescription && (
                <p className="text-xs text-neutral-400 mt-0.5 line-clamp-1">
                  {s.plannedDescription}
                </p>
              )}
              {isDone && s.actualNotes && (
                <p className="text-xs text-teal-600 mt-0.5 line-clamp-1">
                  Ghi chú: {s.actualNotes}
                </p>
              )}
              {isScheduled && (
                <p className="text-xs text-amber-600 mt-0.5">Đã có lịch tái khám</p>
              )}
              {!isDone && !isScheduled && (
                <p className="text-xs text-neutral-400 mt-0.5">Chưa lên lịch</p>
              )}
            </div>
            {s.sessionFee > 0 && (
              <p className="text-xs text-neutral-500 shrink-0">{fmtMoney(s.sessionFee)}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

// Kỳ thu tiền tiếp theo chưa được thanh toán
function NextPaymentInfo({ schedules }: { schedules: PaymentScheduleResponse[] }) {
  const next = schedules.find(s => s.status === 0 || s.status === 2);
  if (!next) return null;
  const badge = getPaymentStatusBadge(next.status);
  return (
    <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mt-3">
      <CreditCard size={14} className="text-amber-500 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-xs text-amber-700 font-medium">Kỳ thanh toán tiếp theo</p>
        <p className="text-xs text-amber-600 mt-0.5">
          {next.sessionLabel} — Đến hạn: {fmtDate(next.dueDate)}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <p className="text-xs font-medium text-amber-700">{fmtMoney(next.amount)}</p>
        <span className={badge.cls}>{badge.label}</span>
      </div>
    </div>
  );
}

// Hiển thị ngày khám tiếp theo nếu plan còn hoạt động
function NextBookingInfo({ plan }: { plan: TreatmentPlanResponse }) {
  if (!plan.nextBookingDate) return null;
  return (
    <div className="flex items-center gap-3 bg-teal-50 border border-teal-200 rounded-xl px-3 py-2 mt-2">
      <CalendarDays size={14} className="text-teal-500 shrink-0" />
      <div className="flex-1">
        <p className="text-xs text-teal-700 font-medium">Lịch khám tiếp theo</p>
        <p className="text-xs text-teal-600 mt-0.5">{fmtDate(plan.nextBookingDate)}</p>
      </div>
    </div>
  );
}

interface TreatmentPlanCardProps {
  plan: TreatmentPlanResponse;
}

// Card hiển thị một kế hoạch điều trị, có thể mở rộng xem timeline buổi khám
export default function TreatmentPlanCard({ plan }: TreatmentPlanCardProps) {
  const [expanded, setExpanded] = useState(false);
  const badge = getPlanStatusBadge(plan.status);

  const total      = plan.totalSessions ?? 0;
  const done       = plan.completedSessions ?? 0;
  const sessionPct = total > 0 ? Math.round((done / total) * 100) : 0;
  const amountPct  = plan.totalAmount > 0
    ? Math.round((plan.amountPaid / plan.totalAmount) * 100)
    : 0;

  return (
    <div className="card p-5 space-y-3">
      {/* Tiêu đề và badge trạng thái */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-neutral-800">{plan.planTitle}</p>
          <p className="text-xs text-neutral-400 mt-0.5">
            {getPlanTypeLabel(plan.planType)} &middot; Bác sĩ: {plan.doctorName}
          </p>
        </div>
        <span className={badge.cls}>{badge.label}</span>
      </div>

      {/* Thanh tiến độ buổi khám */}
      {total > 0 && (
        <div>
          <div className="flex justify-between items-center mb-1">
            <p className="text-xs text-neutral-500">Tiến độ điều trị</p>
            <p className="text-xs font-medium text-neutral-700">{done} / {total} buổi</p>
          </div>
          <div className="h-2 bg-neutral-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-teal-500 rounded-full transition-all"
              style={{ width: `${sessionPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Thanh tiến độ tài chính */}
      <div>
        <div className="flex justify-between items-center mb-1">
          <p className="text-xs text-neutral-500">Thanh toán</p>
          <p className="text-xs font-medium text-neutral-700">
            {fmtMoney(plan.amountPaid)} / {fmtMoney(plan.totalAmount)}
          </p>
        </div>
        <div className="h-2 bg-neutral-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-dental-primary rounded-full transition-all"
            style={{ width: `${amountPct}%` }}
          />
        </div>
      </div>

      {/* Ngày bắt đầu và dự kiến kết thúc */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
        <span>Bắt đầu: {fmtDate(plan.startDate)}</span>
        {plan.endDate && <span>Dự kiến kết thúc: {fmtDate(plan.endDate)}</span>}
      </div>

      {/* Kỳ thu tiền tiếp theo */}
      {plan.paymentSchedules && plan.paymentSchedules.length > 0 && (
        <NextPaymentInfo schedules={plan.paymentSchedules} />
      )}

      {/* Lịch khám tiếp theo */}
      <NextBookingInfo plan={plan} />

      {/* Nút mở rộng timeline buổi khám */}
      {plan.sessions && plan.sessions.length > 0 && (
        <button
          onClick={() => setExpanded(e => !e)}
          className="flex items-center gap-1 text-xs text-teal-600 hover:text-teal-700 transition-colors"
        >
          {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          {expanded ? "Thu gọn" : `Xem ${plan.sessions.length} buổi khám`}
        </button>
      )}

      {expanded && plan.sessions && (
        <SessionTimeline sessions={plan.sessions} />
      )}
    </div>
  );
}
