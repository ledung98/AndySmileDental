// Tab "Trả góp" — hiển thị kế hoạch điều trị đang ACTIVE, thu ngân bấm thu từng kỳ
import SkeletonRow from "../../../../components/ui/SkeletonRow";
import Pagination from "../../../../components/ui/Pagination";
import { formatCurrency, formatDate } from "../../../../utils/formatUtils";
import { Receipt } from "lucide-react";
import type { TreatmentPlanSummary } from "../../../../api/cashierApi";
import { planTypeLabel } from "./cashierUtils";

interface Props {
  plans: TreatmentPlanSummary[];
  loading: boolean;
  totalElements: number;
  totalPages: number;
  page: number;
  pageSize: number;
  onPageChange: (p: number) => void;
  onPageSizeChange: (s: number) => void;
  onOpenModal: (plan: TreatmentPlanSummary) => void;
}

// Bảng danh sách kế hoạch trả góp đang hoạt động
export default function TreatmentPlanTab({
  plans,
  loading,
  totalElements,
  totalPages,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onOpenModal,
}: Props) {
  return (
    <>
      <div className="card p-0 overflow-x-auto">
        <table className="data-table w-full">
          <thead>
            <tr>
              <th>Bệnh nhân</th>
              <th>Loại kế hoạch</th>
              <th>Tiêu đề</th>
              <th>Tổng kế hoạch</th>
              <th>Đã trả</th>
              <th>Còn lại</th>
              <th>Kỳ tiếp theo</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading &&
              Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} cols={8} />)}

            {!loading && plans.length === 0 && (
              <tr>
                <td colSpan={8} className="py-4">
                  <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center mx-4">
                    <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
                      <Receipt size={18} className="text-neutral-400" />
                    </div>
                    <p className="text-sm font-medium text-neutral-600">Không có kế hoạch trả góp</p>
                    <p className="text-xs text-neutral-400 mt-1">Không có kế hoạch điều trị nào đang hoạt động.</p>
                  </div>
                </td>
              </tr>
            )}

            {plans.map((plan) => {
              const remaining = plan.totalAmount - plan.amountPaid;
              // Tìm kỳ PENDING (0) hoặc quá hạn (2) đầu tiên — đó là kỳ cần thu tiếp theo
              const nextSchedule = plan.paymentSchedules.find(
                (s) => s.status === 0 || s.status === 2,
              );
              return (
                <tr key={plan.treatmentPlanId}>
                  <td>
                    <p className="text-sm font-medium text-neutral-800">{plan.patientName}</p>
                    <p className="text-xs text-neutral-400">{plan.doctorName}</p>
                  </td>
                  <td>
                    <span className="badge badge-neutral">{planTypeLabel(plan.planType)}</span>
                  </td>
                  <td className="text-neutral-700">{plan.planTitle}</td>
                  <td className="font-medium text-neutral-800">
                    {formatCurrency(plan.totalAmount)}
                  </td>
                  <td className="text-dental-600">
                    {formatCurrency(plan.amountPaid)}
                  </td>
                  <td className="font-medium">
                    <span className={remaining > 0 ? "text-red-500" : "text-dental-600"}>
                      {formatCurrency(remaining)}
                    </span>
                  </td>
                  <td className="text-xs">
                    {nextSchedule ? (
                      <div>
                        <p className="font-medium text-neutral-800">
                          {formatCurrency(nextSchedule.amount)}
                        </p>
                        <p className="text-neutral-400">
                          Hạn: {formatDate(nextSchedule.dueDate)}
                        </p>
                        {nextSchedule.status === 2 && (
                          <span className="badge badge-danger text-xs">Quá hạn</span>
                        )}
                      </div>
                    ) : (
                      <span className="text-dental-500">Đã thu xong</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {nextSchedule ? (
                      <button
                        className="btn btn-primary text-xs py-1.5 px-3"
                        onClick={() => onOpenModal(plan)}
                      >
                        Thu kỳ này
                      </button>
                    ) : (
                      <span className="text-xs text-neutral-400">Hoàn thành</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        totalElements={totalElements}
        itemLabel="kế hoạch"
        onPageChange={onPageChange}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
      />
    </>
  );
}
