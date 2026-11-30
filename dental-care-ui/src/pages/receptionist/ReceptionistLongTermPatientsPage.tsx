// Trang bệnh nhân điều trị dài hạn — Lễ tân xem danh sách plan ACTIVE có hoạt động trong tháng
import { useState, useCallback } from "react";
import { toast } from "sonner";
import { ClipboardList, CalendarDays, CreditCard } from "lucide-react";
import { getActiveTreatmentPlansThisMonth } from "../../api/treatmentPlanApi";
import type { TreatmentPlanResponse } from "../../types/treatmentPlan";
import { getErrorMessage } from "../../utils/errorUtils";
import PageHeader from "../../components/ui/PageHeader";
import SearchBar from "../../components/ui/SearchBar";
import Pagination from "../../components/ui/Pagination";
import StatusBadge from "../../components/ui/StatusBadge";
import useAutoLoad from "../../hooks/useAutoLoad";

const PAGE_SIZE = 15;

// Định dạng ngày yyyy-MM-dd sang dd/MM/yyyy
const fmtDate = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("vi-VN");
};

// Định dạng tiền VND
const fmtMoney = (amount: number): string =>
  amount.toLocaleString("vi-VN") + "đ";

// Lấy tháng hiện tại dạng "yyyy-MM"
function getCurrentYearMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function getPlanTypeName(type: number): string {
  switch (type) {
    case 0: return "Niềng răng";
    case 1: return "Implant";
    default: return "Khác";
  }
}

// Ánh xạ trạng thái plan sang props của StatusBadge
function getPlanStatusProps(status: number): { label: string; variant: "success" | "neutral" | "danger" | "warning" } {
  switch (status) {
    case 0: return { label: "Đang điều trị", variant: "success" };
    case 1: return { label: "Hoàn thành", variant: "neutral" };
    case 2: return { label: "Đã hủy", variant: "danger" };
    case 3: return { label: "Tạm dừng", variant: "warning" };
    default: return { label: "Không rõ", variant: "neutral" };
  }
}

// Tìm kỳ thu tiền gần nhất chưa thanh toán trong plan
function getNextPayment(plan: TreatmentPlanResponse): { amount: number; dueDate: string; isOverdue: boolean } | null {
  if (!plan.paymentSchedules || plan.paymentSchedules.length === 0) return null;
  const next = plan.paymentSchedules.find((s) => s.status === 0 || s.status === 2);
  if (!next) return null;
  return {
    amount: next.amount,
    dueDate: next.dueDate,
    isOverdue: next.status === 2,
  };
}

// Skeleton hàng trong bảng
function RowSkeleton() {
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

export default function ReceptionistLongTermPatientsPage() {
  const [plans, setPlans] = useState<TreatmentPlanResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [yearMonth, setYearMonth] = useState(getCurrentYearMonth());

  const fetchPlans = useCallback(async () => {
    setLoading(true);
    try {
      // Truyền keyword để lọc theo tên bệnh nhân hoặc tên kế hoạch
      const res = await getActiveTreatmentPlansThisMonth({
        yearMonth,
        page,
        size: PAGE_SIZE,
        keyword: keyword || undefined,
      });
      const d = res.data.data;
      setPlans(d.content);
      setTotalPages(d.totalPages);
      setTotalElements(d.totalElements);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải danh sách bệnh nhân điều trị dài hạn"));
    } finally {
      setLoading(false);
    }
  }, [yearMonth, page, keyword]);

  useAutoLoad(fetchPlans);

  const handleSearch = () => {
    setPage(0);
    setKeyword(keywordInput.trim());
  };

  const showSkeleton = loading && plans.length === 0;

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb={[{ label: "Lễ tân" }, { label: "Bệnh nhân điều trị dài hạn" }]}
        title="Bệnh nhân điều trị dài hạn"
        subtitle={`Kế hoạch ACTIVE có tái khám hoặc thu tiền trong tháng — ${totalElements} kế hoạch`}
      />

      {/* Filter bar */}
      <div className="card p-3">
        <div className="flex flex-wrap gap-3">
          <SearchBar
            value={keywordInput}
            onChange={setKeywordInput}
            onSearch={handleSearch}
            placeholder="Tên bệnh nhân hoặc tên kế hoạch..."
            className="flex-1 min-w-60"
          />
          <div className="flex items-center gap-2">
            <label className="form-label whitespace-nowrap">Tháng xem</label>
            <input
              type="month"
              className="form-input"
              value={yearMonth}
              onChange={(e) => {
                setPage(0);
                setYearMonth(e.target.value);
              }}
            />
          </div>
        </div>
      </div>

      {/* Bảng dữ liệu */}
      <div className="card p-0 overflow-x-auto">
        <table className="data-table w-full">
          <thead>
            <tr>
              <th>Bệnh nhân</th>
              <th>Tên kế hoạch</th>
              <th>Loại</th>
              <th>Bác sĩ</th>
              <th>Trạng thái</th>
              <th>Kỳ thu tiền tiếp theo</th>
              <th>Ngày tái khám</th>
            </tr>
          </thead>
          <tbody>
            {showSkeleton &&
              Array.from({ length: 8 }).map((_, i) => <RowSkeleton key={i} />)}

            {!loading && plans.length === 0 && (
              <tr>
                <td colSpan={7} className="py-6">
                  <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center mx-4">
                    <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
                      <ClipboardList size={18} className="text-neutral-400" />
                    </div>
                    <p className="text-sm font-medium text-neutral-600">Không có kế hoạch nào</p>
                    <p className="text-xs text-neutral-400 mt-1">Không có kế hoạch điều trị nào có hoạt động trong tháng này.</p>
                  </div>
                </td>
              </tr>
            )}

            {plans.map((plan) => {
              const statusProps = getPlanStatusProps(plan.status);
              const nextPayment = getNextPayment(plan);
              const total = plan.totalSessions ?? 0;
              const done = plan.completedSessions ?? 0;

              return (
                <tr key={plan.treatmentPlanId}>
                  {/* Tên bệnh nhân */}
                  <td className="px-4 py-3">
                    <p className="text-sm font-medium text-neutral-800">{plan.patientName}</p>
                  </td>

                  {/* Tên kế hoạch + tiến độ buổi khám */}
                  <td className="px-4 py-3">
                    <p className="text-sm text-neutral-700">{plan.planTitle}</p>
                    {total > 0 && (
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-neutral-100 rounded-full overflow-hidden w-20">
                          <div
                            className="h-full bg-dental-500 rounded-full"
                            style={{ width: `${Math.round((done / total) * 100)}%` }}
                          />
                        </div>
                        <span className="text-xs text-neutral-400 whitespace-nowrap">{done}/{total} buổi</span>
                      </div>
                    )}
                  </td>

                  {/* Loại plan */}
                  <td className="px-4 py-3">
                    <span className="badge badge-neutral text-xs">{getPlanTypeName(plan.planType)}</span>
                  </td>

                  {/* Bác sĩ phụ trách */}
                  <td className="px-4 py-3 text-sm text-neutral-600">{plan.doctorName}</td>

                  {/* Trạng thái — dùng StatusBadge thay hardcode */}
                  <td className="px-4 py-3">
                    <StatusBadge label={statusProps.label} variant={statusProps.variant} />
                  </td>

                  {/* Kỳ thu tiền tiếp theo */}
                  <td className="px-4 py-3">
                    {nextPayment ? (
                      <div className="flex items-start gap-1.5">
                        <CreditCard
                          size={13}
                          className={nextPayment.isOverdue ? "text-red-500 shrink-0 mt-0.5" : "text-dental-500 shrink-0 mt-0.5"}
                        />
                        <div>
                          <p className={["text-xs font-medium", nextPayment.isOverdue ? "text-red-500" : "text-neutral-700"].join(" ")}>
                            {fmtMoney(nextPayment.amount)}
                          </p>
                          <p className={["text-xs", nextPayment.isOverdue ? "text-red-500" : "text-neutral-400"].join(" ")}>
                            {nextPayment.isOverdue ? "Quá hạn: " : "Đến hạn: "}
                            {fmtDate(nextPayment.dueDate)}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-neutral-400">Đã thanh toán hết</span>
                    )}
                  </td>

                  {/* Ngày tái khám sắp tới */}
                  <td className="px-4 py-3">
                    {plan.nextBookingDate ? (
                      <div className="flex items-center gap-1.5">
                        <CalendarDays size={13} className="text-dental-500 shrink-0" />
                        <span className="text-xs text-dental-700">{fmtDate(plan.nextBookingDate)}</span>
                      </div>
                    ) : (
                      <span className="text-xs text-neutral-400">—</span>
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
        pageSize={PAGE_SIZE}
        itemLabel="kế hoạch"
        onPageChange={setPage}
      />
    </div>
  );
}
