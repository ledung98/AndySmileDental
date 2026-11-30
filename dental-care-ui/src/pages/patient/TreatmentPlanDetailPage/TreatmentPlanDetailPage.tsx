// TreatmentPlanDetailPage: orchestrator
// Quản lý data fetching, tab state. Render layout chính và delegate nội dung tab sang
// TreatmentTab, FollowUpTab. Các component nhỏ ProgressBar, SessionIcon nằm trong cùng subfolder.

import { useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { CalendarDays } from "lucide-react";
import { getPatientTreatmentPlanById } from "../../../api/treatmentPlanApi";
import { getMyBookings } from "../../../api/bookingPublicApi";
import type { TreatmentPlanResponse } from "../../../types/treatmentPlan";
import type { BookingResult } from "../../../api/bookingPublicApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import TreatmentTab from "./TreatmentTab";
import FollowUpTab from "./FollowUpTab";
import useAutoLoad from "../../../hooks/useAutoLoad";

const PLAN_TYPE_LABEL: Record<number, string> = {
  0: "Niềng răng (Braces)",
  1: "Cấy ghép Implant",
  2: "Khác",
};

const PLAN_STATUS_LABEL: Record<number, string> = {
  0: "Đang điều trị",
  1: "Hoàn thành",
  2: "Đã huỷ",
  3: "Tạm dừng",
};

const PLAN_STATUS_BADGE: Record<number, string> = {
  0: "badge-warning",
  1: "badge-success",
  2: "badge-danger",
  3: "badge-neutral",
};

const formatCurrency = (value: number) =>
  value.toLocaleString("vi-VN", { style: "currency", currency: "VND" });

const fmtDate = (iso: string | null | undefined): string => {
  if (!iso) return "Chưa xác định";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("vi-VN");
};

export default function TreatmentPlanDetailPage() {
  const { planId } = useParams<{ planId: string }>();
  const navigate = useNavigate();
  const [plan, setPlan] = useState<TreatmentPlanResponse | null>(null);
  const [followUps, setFollowUps] = useState<BookingResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"overview" | "treatment" | "followup">("overview");

  const loadData = useCallback(async () => {
    if (!planId) return;
    setLoading(true);
    try {
      const [planRes, bookingsRes] = await Promise.all([
        getPatientTreatmentPlanById(planId),
        getMyBookings({ size: 100 }),
      ]);
      const planData = planRes.data.data;
      setPlan(planData);
      // Lọc booking FOLLOW_UP (bookingType=2) của bệnh nhân để hiển thị ở tab kiểm tra định kỳ
      // BE hiện chưa trả sourceTreatmentPlanId qua BookingResult nên lấy tất cả follow-up của account
      const allBookings = bookingsRes.data.data.content;
      setFollowUps(allBookings.filter(b => b.bookingType === 2));
    } catch (err) {
      toast.error(getErrorMessage(err, "Không tải được kế hoạch điều trị."));
    } finally {
      setLoading(false);
    }
  }, [planId]);

  useAutoLoad(loadData);

  if (loading) {
    return (
      <div className="p-6 space-y-4">
        <div className="h-8 bg-neutral-100 rounded w-32 animate-pulse" />
        <div className="card h-48 animate-pulse" />
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="p-6 text-neutral-500">
        Không tìm thấy kế hoạch điều trị, hoặc bạn không có quyền xem.
      </div>
    );
  }

  const TABS = [
    { key: "overview" as const, label: "Tổng quan" },
    { key: "treatment" as const, label: "Kế hoạch & Tiến độ" },
    { key: "followup" as const, label: `Kiểm tra định kỳ (${followUps.length})` },
  ];

  return (
    <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-5">
      {/* Header điều hướng và badge trạng thái */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <button
          className="btn btn-secondary text-xs py-1.5 px-3"
          onClick={() => navigate("/patient/treatment-plans")}
        >
          ← Quay lại
        </button>
        <span className={`badge ${PLAN_STATUS_BADGE[plan.status]}`}>
          {PLAN_STATUS_LABEL[plan.status]}
        </span>
      </div>

      {/* Card thông tin chính của kế hoạch */}
      <div className="card space-y-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <h2 className="text-base font-medium text-neutral-800">{plan.planTitle}</h2>
          <span className="badge badge-info">{PLAN_TYPE_LABEL[plan.planType]}</span>
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <p className="form-label">Bệnh nhân</p>
            <p className="text-neutral-800">{plan.patientName}</p>
          </div>
          <div>
            <p className="form-label">Bác sĩ phụ trách</p>
            <p className="text-neutral-800">{plan.doctorName}</p>
          </div>
          <div>
            <p className="form-label">Ngày bắt đầu</p>
            <p className="text-neutral-800">{fmtDate(plan.startDate)}</p>
          </div>
          <div>
            <p className="form-label">Ngày kết thúc (dự kiến)</p>
            <p className="text-neutral-800">{fmtDate(plan.endDate ?? null)}</p>
          </div>
        </div>
        {plan.description && (
          <div>
            <p className="form-label">Mô tả</p>
            <p className="text-neutral-700 text-xs">{plan.description}</p>
          </div>
        )}
        {plan.notes && (
          <div>
            <p className="form-label">Ghi chú bác sĩ</p>
            <p className="text-neutral-600 text-xs">{plan.notes}</p>
          </div>
        )}
      </div>

      {/* Tabs điều hướng */}
      <div className="flex border-b border-neutral-200 gap-1">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={[
              "px-3 py-2 text-xs font-medium border-b-2 transition-colors",
              tab === t.key
                ? "border-dental-500 text-dental-600"
                : "border-transparent text-neutral-500 hover:text-neutral-700",
            ].join(" ")}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Nội dung từng tab */}
      {tab === "overview" && (
        <div className="card space-y-3">
          <div className="grid grid-cols-3 gap-3 text-center text-xs">
            <div>
              <p className="text-neutral-400">Tổng chi phí</p>
              <p className="font-medium text-neutral-800 mt-1">{formatCurrency(plan.totalAmount)}</p>
            </div>
            <div>
              <p className="text-neutral-400">Tiền cọc</p>
              <p className="font-medium text-neutral-800 mt-1">{formatCurrency(plan.initialDeposit)}</p>
            </div>
            <div>
              <p className="text-neutral-400">Đã thanh toán</p>
              <p className="font-medium text-dental-600 mt-1">{formatCurrency(plan.amountPaid)}</p>
            </div>
          </div>
          {plan.nextBookingDate && (
            <div className="flex items-center gap-2 text-sm text-neutral-600 border-t border-neutral-100 pt-3">
              <CalendarDays size={14} className="text-dental-500 shrink-0" />
              <span>
                Lịch tái khám kế tiếp:{" "}
                <span className="font-medium text-neutral-800">{fmtDate(plan.nextBookingDate)}</span>
              </span>
            </div>
          )}
        </div>
      )}
      {tab === "treatment" && <TreatmentTab plan={plan} />}
      {tab === "followup" && <FollowUpTab followUps={followUps} />}
    </div>
  );
}
