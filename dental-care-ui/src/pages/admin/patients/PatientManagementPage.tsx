// Trang quản lý bệnh nhân — danh sách, tìm kiếm, khoá tài khoản, hợp nhất hồ sơ
import { useState, useEffect, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import { GitMerge } from "lucide-react";
import {
  getPatients,
  getPatientsReceptionist,
  lockPatient,
  unlockPatient,
  lockPatientReceptionist,
  unlockPatientReceptionist,
} from "../../../api/patientApi";
import type { PatientResponse } from "../../../api/patientApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import useDebounce from "../../../hooks/useDebounce";
import PageHeader from "../../../components/ui/PageHeader";
import FilterBar, { FilterSearch } from "../../../components/ui/FilterBar";
import Pagination from "../../../components/ui/Pagination";
import PatientTable from "./PatientManagementPage/PatientTable";
import LockPatientModal from "./PatientManagementPage/LockPatientModal";
import MergePatientModal from "./PatientManagementPage/MergePatientModal";

export default function PatientManagementPage() {
  const location = useLocation();
  // Suy basePath từ pathname: /receptionist/patients -> /receptionist, /admin/patients -> /admin
  const basePath = location.pathname.startsWith("/receptionist")
    ? "/receptionist"
    : "/admin";

  const [patients, setPatients] = useState<PatientResponse[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(false);

  // Modal states
  const [lockTarget, setLockTarget] = useState<PatientResponse | null>(null);
  const [submittingLock, setSubmittingLock] = useState(false);
  const [showMerge, setShowMerge] = useState(false);

  // isInitialLoad: true khi đang loading lần đầu chưa có dữ liệu nào, false sau khi đã fetch xong ít nhất 1 lần
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const isInitialLoad = loading && !hasLoadedOnce;

  const debouncedKeyword = useDebounce(keyword, 400);

  // Tải danh sách patient, gọi đúng endpoint theo role
  const fetchPatients = useCallback(() => {
    const apiFn =
      basePath === "/receptionist" ? getPatientsReceptionist : getPatients;
    setTimeout(async () => {
      setLoading(true);
      try {
        const res = await apiFn({
          keyword: debouncedKeyword || undefined,
          page,
          size: pageSize,
        });
        const d = res.data.data;
        setPatients(d.content);
        setTotalPages(d.totalPages);
        setTotalElements(d.totalElements);
      } catch (err) {
        toast.error(getErrorMessage(err, "Không thể tải danh sách bệnh nhân"));
      } finally {
        setLoading(false);
        setHasLoadedOnce(true);
      }
    }, 0);
  }, [debouncedKeyword, page, pageSize, basePath]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  // Xử lý lock hoặc unlock tài khoản
  const handleLockToggle = async () => {
    if (!lockTarget) return;
    setSubmittingLock(true);
    const lockFn =
      basePath === "/receptionist" ? lockPatientReceptionist : lockPatient;
    const unlockFn =
      basePath === "/receptionist" ? unlockPatientReceptionist : unlockPatient;
    try {
      if (lockTarget.accountLocked) {
        await unlockFn(lockTarget.patientId);
        toast.success(`Đã mở khoá tài khoản ${lockTarget.fullName}`);
      } else {
        await lockFn(lockTarget.patientId);
        toast.success(`Đã khoá tài khoản ${lockTarget.fullName}`);
      }
      setLockTarget(null);
      fetchPatients();
    } catch (err) {
      toast.error(getErrorMessage(err, "Thao tác thất bại"));
    } finally {
      setSubmittingLock(false);
    }
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      <PageHeader
        breadcrumb={[{ label: "Quản trị" }, { label: "Bệnh nhân" }]}
        title="Quản lý bệnh nhân"
        subtitle={`Tổng cộng ${totalElements} bệnh nhân`}
        action={
          <button
            className="btn btn-secondary flex items-center gap-2"
            onClick={() => setShowMerge(true)}
          >
            <GitMerge size={16} /> Merge hồ sơ
          </button>
        }
      />

      {/* Filter Bar */}
      <FilterBar>
        <FilterSearch
          value={keyword}
          onChange={(v) => { setKeyword(v); setPage(0); }}
          onSearch={() => {}}
          placeholder="Tìm theo tên, SĐT, email..."
        />
      </FilterBar>

      {/* PageSizeSelect — độc lập giữa filter bar và bảng, onChange reset page về 0 */}
      <div className="flex justify-end">
        <div className="flex items-center gap-2 text-sm text-neutral-500 whitespace-nowrap">
          <span>Hiển thị</span>
          <select
            value={pageSize}
            onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}
            className="form-input py-1 px-2 text-sm"
            style={{ width: "auto" }}
          >
            {[10, 20, 50, 100].map((s) => (
              <option key={s} value={s}>{s} dòng</option>
            ))}
          </select>
        </div>
      </div>

      {/* Bảng danh sách */}
      <div className="card overflow-hidden p-0">
        <PatientTable
          patients={patients}
          loading={loading}
          isInitialLoad={isInitialLoad}
          basePath={basePath}
          onLock={setLockTarget}
        />

        <div className="px-4 py-3 border-t border-neutral-100">
          <Pagination
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            itemLabel="bệnh nhân"
            onPageChange={setPage}
            pageSize={pageSize}
          />
        </div>
      </div>

      {/* Modal khoá / mở khoá */}
      {lockTarget && (
        <LockPatientModal
          target={lockTarget}
          submitting={submittingLock}
          onConfirm={handleLockToggle}
          onClose={() => setLockTarget(null)}
        />
      )}

      {/* Modal merge hồ sơ */}
      {showMerge && (
        <MergePatientModal
          onMerged={fetchPatients}
          onClose={() => setShowMerge(false)}
        />
      )}
    </div>
  );
}
