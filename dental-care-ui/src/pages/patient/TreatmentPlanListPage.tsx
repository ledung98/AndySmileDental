import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ClipboardList } from "lucide-react";
import { getMyPatientTreatmentPlans } from "../../api/treatmentPlanApi";
import type { TreatmentPlanResponse } from "../../types/treatmentPlan";
import { getErrorMessage } from "../../utils/errorUtils";

// Nhãn cho loại kế hoạch
const PLAN_TYPE_LABEL: Record<number, string> = {
  0: "Niềng răng (Braces)",
  1: "Cấy ghép Implant",
  2: "Khác",
};

// Nhãn + class badge cho trạng thái kế hoạch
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

// Skeleton một dòng trong lúc tải danh sách
function PlanRowSkeleton() {
  return (
    <tr className="animate-pulse">
      {Array.from({ length: 6 }).map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 bg-neutral-100 rounded w-full" />
        </td>
      ))}
    </tr>
  );
}

export default function TreatmentPlanListPage() {
  const navigate = useNavigate();
  const [plans, setPlans] = useState<TreatmentPlanResponse[]>([]);
  const [loading, setLoading] = useState(true);

  // Tải toàn bộ kế hoạch điều trị thuộc mọi profile của account đang đăng nhập
  const fetchPlans = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getMyPatientTreatmentPlans();
      setPlans(res.data.data);
    } catch (err) {
      toast.error(
        getErrorMessage(err, "Không thể tải danh sách kế hoạch điều trị"),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    Promise.resolve().then(() => {
      if (isMounted) fetchPlans();
    });
    return () => {
      isMounted = false;
    };
  }, [fetchPlans]);

  const showSkeleton = loading && plans.length === 0;

  return (
    <div className="space-y-4 p-4 md:p-6">
      {/* Header */}
      <div>
        <h1 className="page-title">Kế hoạch điều trị</h1>
        <p className="page-subtitle">
          Danh sách kế hoạch điều trị niềng răng hoặc cấy ghép Implant của bạn
          và người thân trong hồ sơ
        </p>
      </div>

      {/* Table */}
      <div className="card p-0 overflow-x-auto">
        <table className="data-table w-full">
          <thead>
            <tr>
              <th>Hồ sơ bệnh nhân</th>
              <th>Loại kế hoạch</th>
              <th>Tên kế hoạch</th>
              <th>Ngày bắt đầu</th>
              <th>Tổng chi phí</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {showSkeleton &&
              Array.from({ length: 4 }).map((_, i) => (
                <PlanRowSkeleton key={i} />
              ))}
            {!loading && plans.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="py-16 text-center text-sm text-neutral-400"
                >
                  <ClipboardList size={32} className="mx-auto mb-2 opacity-30" />
                  Bạn chưa có kế hoạch điều trị nào
                </td>
              </tr>
            )}
            {plans.map((plan) => (
              <tr
                key={plan.treatmentPlanId}
                className="cursor-pointer hover:bg-neutral-50"
                onClick={() =>
                  navigate(`/patient/treatment-plans/${plan.treatmentPlanId}`)
                }
              >
                <td className="px-4 py-3 text-sm font-medium text-neutral-800">
                  {plan.patientName}
                </td>
                <td className="px-4 py-3 text-sm text-neutral-600">
                  {PLAN_TYPE_LABEL[plan.planType] ?? "—"}
                </td>
                <td className="px-4 py-3 text-sm text-neutral-600">
                  {plan.planTitle}
                </td>
                <td className="px-4 py-3 text-sm text-neutral-500 whitespace-nowrap">
                  {plan.startDate}
                </td>
                <td className="px-4 py-3 text-sm text-neutral-700 whitespace-nowrap">
                  {formatCurrency(plan.totalAmount)}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`badge ${PLAN_STATUS_BADGE[plan.status] ?? "badge-neutral"}`}
                  >
                    {PLAN_STATUS_LABEL[plan.status] ?? "Không rõ"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
