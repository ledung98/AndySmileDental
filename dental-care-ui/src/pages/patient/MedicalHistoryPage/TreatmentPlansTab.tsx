import { useState, useEffect } from "react";
import { toast } from "sonner";
import { ClipboardList } from "lucide-react";
import { getMyPatientTreatmentPlans } from "../../../api/treatmentPlanApi";
import type { TreatmentPlanResponse } from "../../../types/treatmentPlan";
import { getErrorMessage } from "../../../utils/errorUtils";
import TreatmentPlanCard from "./TreatmentPlanCard";

// Skeleton cho card kế hoạch điều trị
function PlanCardSkeleton() {
  return (
    <div className="card p-5 animate-pulse space-y-4">
      <div className="flex justify-between">
        <div className="h-4 bg-surface-subtle rounded w-40" />
        <div className="h-5 bg-surface-subtle rounded w-20" />
      </div>
      <div className="h-2 bg-surface-subtle rounded w-full" />
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-3 bg-surface-subtle rounded w-full" />
        ))}
      </div>
    </div>
  );
}

// Tab kế hoạch điều trị: danh sách TreatmentPlan với progress bar và timeline buổi khám.
// ACTIVE (status=0) hiển thị trước, COMPLETED xuống dưới.
export default function TreatmentPlansTab() {
  const [plans, setPlans]   = useState<TreatmentPlanResponse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMyPatientTreatmentPlans()
      .then(res => setPlans(res.data.data))
      .catch(err => toast.error(getErrorMessage(err, "Không thể tải kế hoạch điều trị")))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 2 }).map((_, i) => <PlanCardSkeleton key={i} />)}
      </div>
    );
  }

  if (plans.length === 0) {
    return (
      <div className="card p-10 flex flex-col items-center text-muted text-sm">
        <ClipboardList size={36} className="mb-3 opacity-30" />
        <p>Không có kế hoạch điều trị nào</p>
        <p className="text-xs mt-1 text-placeholder">
          Kế hoạch niềng răng và implant sẽ hiển thị tại đây
        </p>
      </div>
    );
  }

  const sorted = [...plans].sort((a, b) => a.status - b.status);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{plans.length} kế hoạch điều trị</p>
      {sorted.map(plan => (
        <TreatmentPlanCard key={plan.treatmentPlanId} plan={plan} />
      ))}
    </div>
  );
}
