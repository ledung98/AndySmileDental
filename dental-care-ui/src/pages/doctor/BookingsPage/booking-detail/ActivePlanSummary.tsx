// Tóm tắt kế hoạch điều trị đang ACTIVE — hiển thị trong cột trái BookingDetailPage
// Chỉ render khi bệnh nhân có ít nhất 1 plan ở trạng thái ACTIVE (status=0)
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getTreatmentPlansByProfile } from "../../../../api/treatmentPlanApi";
import type { TreatmentPlanResponse } from "../../../../types/treatmentPlan";

interface ActivePlanSummaryProps {
  profileId: string;
}

export default function ActivePlanSummary({ profileId }: ActivePlanSummaryProps) {
  const navigate = useNavigate();
  const [plan, setPlan] = useState<TreatmentPlanResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getTreatmentPlansByProfile(profileId)
      .then((res) => {
        const active = res.data.data.find((p) => p.status === 0) ?? null;
        setPlan(active);
      })
      .catch(() => setPlan(null))
      .finally(() => setLoading(false));
  }, [profileId]);

  if (loading) return <div className="h-10 animate-pulse bg-neutral-100 rounded-xl" />;
  if (!plan) return null;

  const progress =
    plan.totalSessions && plan.totalSessions > 0
      ? Math.min(100, ((plan.completedSessions ?? 0) / plan.totalSessions) * 100)
      : 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-neutral-700 truncate max-w-[160px]">
          {plan.planTitle}
        </span>
        <button
          className="text-xs text-dental-600 hover:underline shrink-0"
          onClick={() => navigate(`/doctor/treatment-plans/${plan.treatmentPlanId}`)}
        >
          Xem đầy đủ
        </button>
      </div>
      <div className="text-xs text-neutral-500">
        {plan.completedSessions ?? 0}/{plan.totalSessions ?? "?"} buổi ·{" "}
        {(plan.amountPaid ?? 0).toLocaleString("vi-VN")}đ /{" "}
        {(plan.totalAmount ?? 0).toLocaleString("vi-VN")}đ
      </div>
      {plan.totalSessions && plan.totalSessions > 0 && (
        <div className="w-full bg-neutral-100 rounded-full h-1.5">
          <div className="bg-dental-500 h-1.5 rounded-full" style={{ width: `${progress}%` }} />
        </div>
      )}
    </div>
  );
}
