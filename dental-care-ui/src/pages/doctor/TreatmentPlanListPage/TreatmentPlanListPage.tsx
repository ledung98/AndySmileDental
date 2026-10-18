// Trang danh sách kế hoạch điều trị dài hạn của bác sĩ (niềng răng, implant)
// Filter client-side theo loại, trạng thái và tên bệnh nhân
import { useState, useEffect, useCallback, useMemo } from "react";
import { toast } from "sonner";
import FilterBar from "../../../components/ui/FilterBar";
import { getMyTreatmentPlans } from "../../../api/treatmentPlanApi";
import type { TreatmentPlanResponse } from "../../../types/treatmentPlan";
import { getErrorMessage } from "../../../utils/errorUtils";
import { TYPE_OPTIONS, STATUS_OPTIONS } from "./treatmentPlanListUtils";
import TreatmentPlanTable from "./TreatmentPlanTable";

export default function TreatmentPlanListPage() {
  const [plans, setPlans] = useState<TreatmentPlanResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [typeFilter, setTypeFilter] = useState<number | "">("");
  const [statusFilter, setStatusFilter] = useState<number | "">(0);
  const [search, setSearch] = useState("");

  // Tải toàn bộ danh sách kế hoạch của bác sĩ đang đăng nhập
  const fetchPlans = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getMyTreatmentPlans();
      setPlans(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải danh sách kế hoạch điều trị"));
    } finally {
      setLoading(false);
      setIsInitialLoad(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    Promise.resolve().then(() => { if (isMounted) fetchPlans(); });
    return () => { isMounted = false; };
  }, [fetchPlans]);

  // Filter client-side — danh sách 1 bác sĩ thường không quá lớn
  const filteredPlans = useMemo(() => {
    return plans.filter((p) => {
      if (typeFilter !== "" && p.planType !== typeFilter) return false;
      if (statusFilter !== "" && p.status !== statusFilter) return false;
      if (search.trim() && !p.patientName?.toLowerCase().includes(search.trim().toLowerCase())) return false;
      return true;
    });
  }, [plans, typeFilter, statusFilter, search]);

  const hasFilter = typeFilter !== "" || statusFilter !== 0 || search.trim() !== "";

  const handleReset = () => {
    setTypeFilter("");
    setStatusFilter(0);
    setSearch("");
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-title">Kế hoạch điều trị</h1>
        <p className="page-subtitle">
          Danh sách bệnh nhân đang niềng răng hoặc cấy ghép Implant — {filteredPlans.length} kế hoạch
        </p>
      </div>

      <FilterBar>
        <input
          type="text"
          placeholder="Tìm theo tên bệnh nhân..."
          className="form-input w-56 shrink-0"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="w-56 shrink-0">
          <select
            className="form-input"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value === "" ? "" : Number(e.target.value))}
          >
            {TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
        <div className="w-48 shrink-0">
          <select
            className="form-input"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value === "" ? "" : Number(e.target.value))}
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
        {hasFilter && (
          <button className="btn btn-secondary text-xs shrink-0" onClick={handleReset}>
            Khôi phục bộ lọc
          </button>
        )}
      </FilterBar>

      <TreatmentPlanTable
        plans={filteredPlans}
        loading={loading}
        isInitialLoad={isInitialLoad}
      />
    </div>
  );
}
