// Trang chi tiết kế hoạch điều trị — hiển thị thông tin tổng quan, lịch thanh toán (Braces)
// và danh sách giai đoạn (Implant). Bác sĩ có thể huỷ kế hoạch đang hoạt động từ đây.
import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { getTreatmentPlanById, cancelTreatmentPlan } from "../../../api/treatmentPlanApi";
import type { TreatmentPlanResponse } from "../../../types/treatmentPlan";
import {
  PLAN_TYPE_LABEL,
  PLAN_STATUS_LABEL,
  PLAN_STATUS_BADGE,
  PAYMENT_SCHEDULE_STATUS_LABEL,
  PAYMENT_SCHEDULE_STATUS_BADGE,
  formatCurrency,
} from "./treatmentPlanConstants";
import { ImplantSessionsSection } from "./ImplantSessionsSection";
import useAutoLoad from "../../../hooks/useAutoLoad";

interface Props {
  planId: string;
}

export function TreatmentPlanDetail({ planId }: Props) {
  const navigate = useNavigate();
  const [plan, setPlan] = useState<TreatmentPlanResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Tải dữ liệu kế hoạch điều trị theo planId
  const loadPlan = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getTreatmentPlanById(planId);
      setPlan(res.data.data);
    } catch {
      toast.error("Không tải được kế hoạch điều trị.");
    } finally {
      setLoading(false);
    }
  }, [planId]);

  useAutoLoad(loadPlan);

  // Huỷ kế hoạch — giữ dữ liệu để tham khảo, không xoá
  const handleCancelPlan = () => {
    toast.warning("Huỷ kế hoạch điều trị này?", {
      description: "Dữ liệu giữ nguyên để tham khảo, không thể hoàn tác.",
      action: {
        label: "Xác nhận huỷ",
        onClick: async () => {
          try {
            await cancelTreatmentPlan(planId);
            toast.success("Đã huỷ kế hoạch điều trị.");
            await loadPlan();
          } catch {
            toast.error("Huỷ kế hoạch điều trị thất bại.");
          }
        },
      },
    });
  };

  if (loading) {
    return <div className="p-6 text-neutral-500">Đang tải...</div>;
  }

  if (!plan) {
    return (
      <div className="p-6 text-neutral-500">
        Không tìm thấy kế hoạch điều trị.
      </div>
    );
  }

  const isActive = plan.status === 0;

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <button className="btn btn-secondary" onClick={() => navigate(-1)}>
          Quay lại
        </button>
        <span className={`badge ${PLAN_STATUS_BADGE[plan.status]}`}>
          {PLAN_STATUS_LABEL[plan.status]}
        </span>
      </div>

      {/* Thông tin tổng quan kế hoạch */}
      <div className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-neutral-800">
            {plan.planTitle}
          </h2>
          <span className="badge badge-info">{PLAN_TYPE_LABEL[plan.planType]}</span>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="form-label">Bệnh nhân</div>
            <div className="text-sm text-neutral-800">{plan.patientName}</div>
          </div>
          <div>
            <div className="form-label">Bác sĩ phụ trách</div>
            <div className="text-sm text-neutral-800">{plan.doctorName}</div>
          </div>
          <div>
            <div className="form-label">Ngày bắt đầu</div>
            <div className="text-sm text-neutral-800">{plan.startDate}</div>
          </div>
          <div>
            <div className="form-label">Ngày kết thúc (dự kiến)</div>
            <div className="text-sm text-neutral-800">
              {plan.endDate || "Chưa xác định"}
            </div>
          </div>
        </div>

        {plan.description && (
          <div>
            <div className="form-label">Mô tả</div>
            <div className="text-sm text-neutral-700">
              {plan.description}
            </div>
          </div>
        )}

        {/* Tóm tắt tài chính */}
        <div className="border-t border-neutral-100 pt-3 grid grid-cols-3 gap-4">
          <div>
            <div className="form-label">Tổng chi phí</div>
            <div className="text-sm text-neutral-800 font-medium">
              {formatCurrency(plan.totalAmount)}
            </div>
          </div>
          <div>
            <div className="form-label">Tiền cọc</div>
            <div className="text-sm text-neutral-800">
              {formatCurrency(plan.initialDeposit)}
            </div>
          </div>
          <div>
            <div className="form-label">Đã thu</div>
            <div className="text-sm text-dental-600 font-medium">
              {formatCurrency(plan.amountPaid)}
            </div>
          </div>
        </div>

        {isActive && (
          <div className="pt-2">
            <button className="btn btn-danger" onClick={handleCancelPlan}>
              Huỷ kế hoạch điều trị
            </button>
          </div>
        )}
      </div>

      {/* Braces: lịch thanh toán tự sinh, chỉ đọc — thu tiền thuộc về Thu ngân */}
      {plan.planType === 0 && (
        <div className="card space-y-3">
          <h3 className="text-sm font-semibold text-neutral-800">
            Lịch thanh toán
          </h3>
          <table className="data-table">
            <thead>
              <tr>
                <th>Kỳ</th>
                <th>Ngày đến hạn</th>
                <th>Số tiền</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {plan.paymentSchedules.map((ps) => (
                <tr key={ps.paymentScheduleId}>
                  <td>{ps.sessionLabel}</td>
                  <td>{ps.dueDate}</td>
                  <td>{formatCurrency(ps.amount)}</td>
                  <td>
                    <span className={`badge ${PAYMENT_SCHEDULE_STATUS_BADGE[ps.status]}`}>
                      {PAYMENT_SCHEDULE_STATUS_LABEL[ps.status]}
                    </span>
                  </td>
                </tr>
              ))}
              {plan.paymentSchedules.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center text-neutral-400">
                    Chưa có kỳ thanh toán nào
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <p className="text-xs text-neutral-500">
            Việc thu tiền từng kỳ do Thu ngân (Admin) thực hiện tại trang Thu ngân, không thực hiện ở đây.
          </p>
        </div>
      )}

      {/* Implant: bác sĩ tự thêm từng giai đoạn thủ công */}
      {plan.planType === 1 && (
        <ImplantSessionsSection
          planId={planId}
          sessions={plan.sessions}
          isActive={isActive}
          onChanged={loadPlan}
        />
      )}
    </div>
  );
}
