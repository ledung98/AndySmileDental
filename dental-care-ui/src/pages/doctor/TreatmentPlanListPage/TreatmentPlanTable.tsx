// Bảng danh sách kế hoạch điều trị: bệnh nhân, loại, tên kế hoạch, ngày bắt đầu, tổng chi phí, trạng thái, thao tác
import { useNavigate } from "react-router-dom";
import { ClipboardList } from "lucide-react";
import type { TreatmentPlanResponse } from "../../../types/treatmentPlan";
import {
  PLAN_TYPE_LABEL,
  PLAN_STATUS_LABEL,
  PLAN_STATUS_BADGE,
  formatCurrency,
  formatDate,
} from "./treatmentPlanListUtils";

// Skeleton một dòng trong lúc tải lần đầu
function PlanRowSkeleton() {
  return (
    <tr className="animate-pulse">
      {Array.from({ length: 7 }).map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 bg-neutral-100 rounded w-full" />
        </td>
      ))}
    </tr>
  );
}

interface TreatmentPlanTableProps {
  plans: TreatmentPlanResponse[];
  loading: boolean;
  isInitialLoad: boolean;
}

export default function TreatmentPlanTable({ plans, loading, isInitialLoad }: TreatmentPlanTableProps) {
  const navigate = useNavigate();
  const showSkeleton = isInitialLoad && loading;

  return (
    <div className={`card p-0 overflow-x-auto transition-opacity duration-150 ${loading && !isInitialLoad ? "opacity-40" : "opacity-100"}`}>
      <table className="data-table w-full">
        <thead>
          <tr>
            <th>Bệnh nhân</th>
            <th>Loại kế hoạch</th>
            <th>Tên kế hoạch</th>
            <th>Ngày bắt đầu</th>
            <th>Tổng chi phí</th>
            <th>Trạng thái</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {showSkeleton && Array.from({ length: 6 }).map((_, i) => <PlanRowSkeleton key={i} />)}
          {!showSkeleton && plans.length === 0 && (
            <tr>
              <td colSpan={7} className="py-16 text-center">
                <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
                  <ClipboardList size={18} className="text-neutral-400" />
                </div>
                <p className="text-sm font-medium text-neutral-600">Chưa có kế hoạch điều trị nào</p>
                <p className="text-xs text-neutral-400 mt-1">Bắt đầu tạo kế hoạch mới từ lịch khám bệnh nhân.</p>
              </td>
            </tr>
          )}
          {plans.map((plan) => (
            <tr key={plan.treatmentPlanId}>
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
                {formatDate(plan.startDate)}
              </td>
              <td className="px-4 py-3 text-sm text-neutral-700 whitespace-nowrap">
                {formatCurrency(plan.totalAmount)}
              </td>
              <td className="px-4 py-3">
                <span className={`badge ${PLAN_STATUS_BADGE[plan.status] ?? "badge-neutral"}`}>
                  {PLAN_STATUS_LABEL[plan.status] ?? "Không rõ"}
                </span>
              </td>
              <td className="px-4 py-3">
                <button
                  className="btn btn-secondary text-xs py-1 px-2"
                  onClick={() => navigate(`/doctor/treatment-plans/${plan.treatmentPlanId}`)}
                >
                  Xem kế hoạch
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
