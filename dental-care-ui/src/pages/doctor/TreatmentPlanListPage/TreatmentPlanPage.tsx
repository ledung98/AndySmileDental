// Router phân nhánh TreatmentPlanPage:
// /doctor/treatment-plans/new?bookingId=xxx  ->  CreateTreatmentPlanForm
// /doctor/treatment-plans/:planId            ->  TreatmentPlanDetail
import { useParams, useSearchParams } from "react-router-dom";
import { CreateTreatmentPlanForm } from "./CreateTreatmentPlanForm";
import { TreatmentPlanDetail } from "./TreatmentPlanDetail";

export default function TreatmentPlanPage() {
  const { planId } = useParams<{ planId: string }>();
  const [searchParams] = useSearchParams();
  const bookingId = searchParams.get("bookingId");

  const isCreateMode = !planId || planId === "new";

  if (isCreateMode) {
    if (!bookingId) {
      return (
        <div className="p-6 text-neutral-500">
          Thiếu bookingId. Vui lòng quay lại trang chi tiết lịch khám.
        </div>
      );
    }
    return <CreateTreatmentPlanForm bookingId={bookingId} />;
  }

  return <TreatmentPlanDetail planId={planId} />;
}
