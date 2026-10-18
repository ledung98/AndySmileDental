// TreatmentTab: tab "Kế hoạch & Tiến độ"
// Hiển thị: ProgressBar tổng thể, tổng hợp tài chính, cảnh báo kỳ thanh toán sắp tới/quá hạn,
// timeline danh sách TreatmentSession với trạng thái và ghi chú bác sĩ.

import { AlertCircle, CalendarDays } from "lucide-react";
import type { TreatmentPlanResponse } from "../../../types/treatmentPlan";
import ProgressBar from "./ProgressBar";
import SessionIcon from "./SessionIcon";

interface TreatmentTabProps {
  plan: TreatmentPlanResponse;
}

const formatCurrency = (value: number) =>
  value.toLocaleString("vi-VN", { style: "currency", currency: "VND" });

const fmtDate = (iso: string | null | undefined): string => {
  if (!iso) return "Chưa xác định";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("vi-VN");
};

export default function TreatmentTab({ plan }: TreatmentTabProps) {
  const total = plan.totalSessions ?? plan.sessions.length;
  const done = plan.completedSessions ?? plan.sessions.filter(s => s.status === 1).length;

  // Tìm kỳ thanh toán tiếp theo: ưu tiên OVERDUE (status 2) trước PENDING (status 0)
  const nextPayment = plan.paymentSchedules.find(ps => ps.status === 0 || ps.status === 2) ?? null;

  return (
    <div className="space-y-4">
      {/* Tóm tắt tài chính và progress */}
      <div className="card">
        <ProgressBar done={done} total={total} />
        <div className="mt-3 grid grid-cols-3 gap-3 text-center text-xs">
          <div>
            <p className="text-neutral-400">Tổng chi phí</p>
            <p className="font-medium text-neutral-800 mt-0.5">{formatCurrency(plan.totalAmount)}</p>
          </div>
          <div>
            <p className="text-neutral-400">Đã thanh toán</p>
            <p className="font-medium text-dental-600 mt-0.5">{formatCurrency(plan.amountPaid)}</p>
          </div>
          <div>
            <p className="text-neutral-400">Còn lại</p>
            <p className="font-medium text-amber-600 mt-0.5">
              {formatCurrency(Math.max(0, plan.totalAmount - plan.amountPaid))}
            </p>
          </div>
        </div>
      </div>

      {/* Banner kỳ thanh toán sắp tới hoặc quá hạn */}
      {nextPayment && (
        <div
          className={[
            "card flex items-start gap-3",
            nextPayment.status === 2
              ? "border-red-200 bg-red-50/40"
              : "border-amber-200 bg-amber-50/40",
          ].join(" ")}
        >
          <AlertCircle
            size={18}
            className={nextPayment.status === 2 ? "text-red-400 shrink-0 mt-0.5" : "text-amber-400 shrink-0 mt-0.5"}
          />
          <div className="text-sm">
            <p className="font-medium text-neutral-700">
              {nextPayment.status === 2 ? "Kỳ thanh toán quá hạn" : "Kỳ thanh toán sắp tới"}
            </p>
            <p className="text-neutral-500 mt-0.5">
              {nextPayment.sessionLabel} — {formatCurrency(nextPayment.amount)} — đến hạn {fmtDate(nextPayment.dueDate)}
            </p>
            <p className="text-xs text-neutral-400 mt-1">Vui lòng đến phòng khám để thanh toán trực tiếp.</p>
          </div>
        </div>
      )}

      {/* Timeline các buổi khám */}
      <div className="card space-y-3">
        <h3 className="text-sm font-medium text-neutral-700">Lịch trình buổi khám</h3>
        {plan.sessions.length === 0 && (
          <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-8 text-center space-y-2">
            <div className="w-10 h-10 rounded-full bg-neutral-100 mx-auto flex items-center justify-center">
              <CalendarDays size={20} className="text-neutral-400" />
            </div>
            <p className="text-sm text-neutral-400">Chưa có buổi khám nào</p>
          </div>
        )}
        <div className="space-y-3">
          {plan.sessions.map((s, idx) => (
            <div key={s.treatmentSessionId} className="flex gap-3">
              <SessionIcon status={s.status} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-sm font-medium text-neutral-700">
                    Buổi {s.sessionOrder ?? idx + 1}: {s.sessionLabel}
                  </p>
                  <span
                    className={[
                      "badge text-xs shrink-0",
                      s.status === 1 ? "badge-success" : s.status === 2 ? "badge-neutral" : "badge-warning",
                    ].join(" ")}
                  >
                    {s.status === 1 ? "Đã xong" : s.status === 2 ? "Bỏ qua" : "Chờ thực hiện"}
                  </span>
                </div>
                {s.plannedDescription && (
                  <p className="text-xs text-neutral-400 mt-0.5">{s.plannedDescription}</p>
                )}
                {s.actualNotes && (
                  <p className="text-xs text-dental-600 mt-0.5">Ghi chú bác sĩ: {s.actualNotes}</p>
                )}
                {s.plannedDate && (
                  <p className="text-xs text-neutral-400 mt-0.5 flex items-center gap-1">
                    <CalendarDays size={11} />
                    {fmtDate(s.plannedDate)}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
