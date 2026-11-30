// Trang quản lý khoa — thêm, sửa, kích hoạt/vô hiệu hóa khoa trong phòng khám
import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  getDepartments,
  deleteDepartment,
  toggleDepartmentActive,
} from "../../../api/departmentApi";
import type { DepartmentResponse } from "../../../types/department";
import { getErrorMessage } from "../../../utils/errorUtils";
import PageHeader from "../../../components/ui/PageHeader";
import FilterBar from "../../../components/ui/FilterBar";
import Pagination from "../../../components/ui/Pagination";
import ConfirmModal from "../../../components/shared/ConfirmModal";
import DepartmentTable from "./DepartmentPage/DepartmentTable";
import DepartmentModal from "./DepartmentPage/DepartmentModal";
import { runAfterEffect } from "../../../hooks/useAutoLoad";

export default function DepartmentPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const page = Number(searchParams.get("page") ?? 0);
  const size = Number(searchParams.get("size") ?? 10);
  const keyword = searchParams.get("keyword") ?? "";
  const from = page * size + 1;

  const [localKeyword, setLocalKeyword] = useState(keyword);
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DepartmentResponse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DepartmentResponse | null>(null);

  // isInitialLoad: true khi đang loading lần đầu, chưa có item nào trong danh sách
  const isInitialLoad = loading && departments.length === 0;

  // Sync localKeyword khi URL keyword thay đổi từ ngoài (browser back/forward), so sánh ngay lúc render
  const [syncedKeyword, setSyncedKeyword] = useState(keyword);
  if (syncedKeyword !== keyword) {
    setSyncedKeyword(keyword);
    setLocalKeyword(keyword);
  }

  // Debounce keyword vào URL
  useEffect(() => {
    const timer = setTimeout(() => {
      if (localKeyword !== (searchParams.get("keyword") ?? "")) {
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          next.set("keyword", localKeyword);
          next.set("page", "0");
          return next;
        });
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [localKeyword, searchParams, setSearchParams]);

  const fetchDepartments = () => {
    setLoading(true);
    getDepartments({ page, size, name: keyword || undefined })
      .then((res) => {
        const data = res.data.data;
        setDepartments(data.content);
        setTotalPages(data.totalPages);
        setTotalElements(data.totalElements);
      })
      .catch(() => toast.error("Không tải được danh sách khoa"))
      .finally(() => setLoading(false));
  };

  useEffect(
    () => runAfterEffect(fetchDepartments),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [page, size, keyword],
  );

  const updateParams = (updates: Record<string, string>) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries(updates).forEach(([k, v]) => next.set(k, v));
      return next;
    });
  };

  const handleToggleActive = async (dept: DepartmentResponse) => {
    try {
      await toggleDepartmentActive(dept.departmentId);
      toast.success(dept.active ? "Đã vô hiệu hoá khoa" : "Đã kích hoạt khoa");
      fetchDepartments();
    } catch (err) {
      toast.error(getErrorMessage(err, "Thao tác thất bại"));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.departmentId;
    setDeleteTarget(null);
    try {
      await deleteDepartment(id);
      toast.success("Đã xoá khoa thành công");
      fetchDepartments();
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể xoá khoa này"));
    }
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      <PageHeader
        breadcrumb={[{ label: "Quản trị" }, { label: "Cài đặt" }, { label: "Khoa" }]}
        title="Quản lý Khoa"
        subtitle="Tạo, chỉnh sửa và quản lý các khoa trong phòng khám"
        action={
          <button
            onClick={() => { setEditing(null); setModalOpen(true); }}
            className="btn btn-primary"
          >
            + Thêm khoa mới
          </button>
        }
      />

      {/* Filter bar */}
      <FilterBar>
        <input
          value={localKeyword}
          onChange={(e) => setLocalKeyword(e.target.value)}
          placeholder="Tìm tên khoa..."
          className="form-input w-64"
        />
      </FilterBar>

      {/* PageSizeSelect — độc lập giữa filter bar và bảng, onChange reset page về 0 */}
      <div className="flex justify-end">
        <div className="flex items-center gap-2 text-sm text-neutral-500 whitespace-nowrap">
          <span>Hiển thị</span>
          <select
            value={size}
            onChange={(e) => updateParams({ size: e.target.value, page: "0" })}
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
        <DepartmentTable
          departments={departments}
          loading={loading}
          isInitialLoad={isInitialLoad}
          from={from}
          keyword={keyword}
          pageSize={size}
          onEdit={(dept) => { setEditing(dept); setModalOpen(true); }}
          onToggleActive={handleToggleActive}
          onDelete={setDeleteTarget}
          onAddFirst={() => { setEditing(null); setModalOpen(true); }}
        />
        <div className="px-4 py-4 border-t border-neutral-200">
          <Pagination
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            itemLabel="khoa"
            onPageChange={(p) => updateParams({ page: String(p) })}
            pageSize={size}
          />
        </div>
      </div>

      {/* Modal tạo / sửa */}
      {modalOpen && (
        <DepartmentModal
          key={editing?.departmentId ?? "create"}
          editing={editing}
          onClose={() => setModalOpen(false)}
          onSaved={fetchDepartments}
        />
      )}

      {/* Modal xác nhận xoá */}
      <ConfirmModal
        open={!!deleteTarget}
        title="Xác nhận xóa khoa"
        message={
          deleteTarget
            ? `Bạn có chắc chắn muốn xóa khoa "${deleteTarget.departmentName}"? Hành động này không thể hoàn tác.`
            : ""
        }
        confirmLabel="Xóa khoa"
        cancelLabel="Huỷ bỏ"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
