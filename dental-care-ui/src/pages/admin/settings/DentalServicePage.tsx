// Trang quản lý dịch vụ nha khoa — thêm, sửa, định giá, kích hoạt/vô hiệu hóa dịch vụ
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import {
  getDentalServices,
  toggleDentalServiceActive,
  deleteDentalService,
} from "../../../api/dentalServiceApi";
import { getActiveDepartments } from "../../../api/departmentApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import useDebounce from "../../../hooks/useDebounce";
import type { DentalServiceResponse } from "../../../types/dentalService";
import type { DepartmentResponse } from "../../../types/department";
import PageHeader from "../../../components/ui/PageHeader";
import Pagination from "../../../components/ui/Pagination";
import ConfirmModal from "../../../components/shared/ConfirmModal";
import DentalServiceFilterBar from "./DentalServicePage/DentalServiceFilterBar";
import DentalServiceTable from "./DentalServicePage/DentalServiceTable";
import DentalServiceModal from "./DentalServicePage/DentalServiceModal";

export default function DentalServicePage() {
  const [services, setServices] = useState<DentalServiceResponse[]>([]);
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [filterDeptId, setFilterDeptId] = useState<number | "">("");
  const [filterType, setFilterType] = useState<number | "">("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DentalServiceResponse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DentalServiceResponse | null>(null);
  const [deleting, setDeleting] = useState(false);

  // isInitialLoad: true khi đang loading lần đầu, chưa có item nào trong danh sách
  const isInitialLoad = loading && services.length === 0;

  const debouncedKeyword = useDebounce(keyword, 400);

  useEffect(() => {
    getActiveDepartments()
      .then((res) => setDepartments(res.data.data.content))
      .catch(() => {});
  }, []);

  const fetchServices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getDentalServices({
        page,
        size: pageSize,
        name: debouncedKeyword,
        departmentId: filterDeptId || undefined,
        serviceType: filterType !== "" ? Number(filterType) : undefined,
      });
      setServices(res.data.data.content);
      setTotalPages(res.data.data.totalPages);
      setTotalElements(res.data.data.totalElements);
    } catch {
      toast.error("Không tải được danh sách dịch vụ");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedKeyword, filterDeptId, filterType]);

  useEffect(() => {
    const timer = setTimeout(() => fetchServices(), 0);
    return () => clearTimeout(timer);
  }, [fetchServices]);

  const handleToggleActive = async (svc: DentalServiceResponse) => {
    try {
      await toggleDentalServiceActive(svc.serviceId);
      toast.success(svc.active ? "Đã vô hiệu hoá dịch vụ" : "Đã kích hoạt dịch vụ");
      fetchServices();
    } catch (err) {
      toast.error(getErrorMessage(err, "Thao tác thất bại"));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDentalService(deleteTarget.serviceId);
      toast.success("Đã xoá dịch vụ thành công");
      setDeleteTarget(null);
      fetchServices();
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể xoá dịch vụ đang được sử dụng"));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      <PageHeader
        breadcrumb={[{ label: "Quản trị" }, { label: "Cài đặt" }, { label: "Dịch vụ" }]}
        title="Quản lý Dịch vụ"
        subtitle="Tạo và quản lý các dịch vụ nha khoa"
        action={
          <button
            onClick={() => { setEditing(null); setModalOpen(true); }}
            className="btn btn-primary"
          >
            + Thêm dịch vụ
          </button>
        }
      />

      {/* Filter bar */}
      <DentalServiceFilterBar
        keyword={keyword}
        filterDeptId={filterDeptId}
        filterType={filterType}
        departments={departments}
        onKeywordChange={(v) => { setKeyword(v); setPage(0); }}
        onDeptChange={(v) => { setFilterDeptId(v); setPage(0); }}
        onTypeChange={(v) => { setFilterType(v); setPage(0); }}
      />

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

      {/* Bảng + Pagination */}
      <div className="card p-0 overflow-hidden">
        <DentalServiceTable
          services={services}
          loading={loading}
          isInitialLoad={isInitialLoad}
          page={page}
          pageSize={pageSize}
          onEdit={(svc) => { setEditing(svc); setModalOpen(true); }}
          onToggleActive={handleToggleActive}
          onDelete={setDeleteTarget}
        />
        <div className="px-4 py-4 border-t border-neutral-200">
          <Pagination
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            itemLabel="dịch vụ"
            onPageChange={setPage}
            pageSize={pageSize}
          />
        </div>
      </div>

      {/* Modal tạo / sửa */}
      {modalOpen && (
        <DentalServiceModal
          key={editing?.serviceId ?? "create"}
          editing={editing}
          departments={departments}
          onClose={() => setModalOpen(false)}
          onSaved={fetchServices}
        />
      )}

      {/* Modal xác nhận xoá */}
      {deleteTarget && (
        <ConfirmModal
          title="Xác nhận xoá dịch vụ"
          message={`Bạn có chắc chắn muốn xoá dịch vụ "${deleteTarget.serviceName}"? Hành động này không thể hoàn tác.`}
          confirmLabel="Xoá dịch vụ"
          confirmVariant="danger"
          submitting={deleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
