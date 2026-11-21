// Trang quản lý phòng khám — thêm, sửa, kích hoạt/vô hiệu hóa phòng theo khoa
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { getRooms, deleteRoom, toggleRoomActive } from "../../../api/roomApi";
import { getActiveDepartments } from "../../../api/departmentApi";
import type { RoomResponse } from "../../../types/room";
import type { DepartmentResponse } from "../../../types/department";
import { getErrorMessage } from "../../../utils/errorUtils";
import PageHeader from "../../../components/ui/PageHeader";
import Pagination from "../../../components/ui/Pagination";
import ConfirmModal from "../../../components/shared/ConfirmModal";
import RoomFilterBar from "./RoomPage/RoomFilterBar";
import RoomTable from "./RoomPage/RoomTable";
import RoomModal from "./RoomPage/RoomModal";

export default function RoomPage() {
  const [rooms, setRooms] = useState<RoomResponse[]>([]);
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterDeptId, setFilterDeptId] = useState<number | "">("");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RoomResponse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RoomResponse | null>(null);
  const [deleting, setDeleting] = useState(false);

  // isInitialLoad: true khi đang loading lần đầu, chưa có item nào trong danh sách
  const isInitialLoad = loading && rooms.length === 0;


  useEffect(() => {
    getActiveDepartments()
      .then((res) => setDepartments(res.data.data.content))
      .catch(() => {});
  }, []);

  const fetchRooms = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getRooms({
        page,
        size: pageSize,
        departmentId: filterDeptId || undefined,
      });
      setRooms(res.data.data.content);
      setTotalPages(res.data.data.totalPages);
      setTotalElements(res.data.data.totalElements);
    } catch {
      toast.error("Không tải được danh sách phòng");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, filterDeptId]);

  useEffect(() => {
    fetchRooms(); // eslint-disable-line react-hooks/set-state-in-effect
  }, [fetchRooms]);

  const handleToggleActive = async (room: RoomResponse) => {
    try {
      await toggleRoomActive(room.roomId);
      toast.success(room.active ? "Đã vô hiệu hoá phòng" : "Đã kích hoạt phòng");
      fetchRooms();
    } catch (err) {
      toast.error(getErrorMessage(err, "Thao tác thất bại"));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteRoom(deleteTarget.roomId);
      toast.success(`Đã xoá phòng "${deleteTarget.roomName}"`);
      setDeleteTarget(null);
      fetchRooms();
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể xoá phòng này"));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      <PageHeader
        breadcrumb={[{ label: "Quản trị" }, { label: "Cài đặt" }, { label: "Phòng" }]}
        title="Quản lý Phòng"
        subtitle="Quản lý phòng khám theo từng khoa"
        action={
          <button
            onClick={() => { setEditing(null); setModalOpen(true); }}
            className="btn btn-primary"
          >
            + Thêm phòng
          </button>
        }
      />

      {/* Filter bar */}
      <RoomFilterBar
        keyword={keyword}
        filterDeptId={filterDeptId}
        departments={departments}
        onKeywordChange={(v) => { setKeyword(v); setPage(0); }}
        onDeptChange={(v) => { setFilterDeptId(v); setPage(0); }}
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
        <RoomTable
          rooms={rooms}
          loading={loading}
          isInitialLoad={isInitialLoad}
          page={page}
          pageSize={pageSize}
          onEdit={(room) => { setEditing(room); setModalOpen(true); }}
          onToggleActive={handleToggleActive}
          onDelete={setDeleteTarget}
          onAddFirst={() => { setEditing(null); setModalOpen(true); }}
        />
        <div className="px-4 py-4 border-t border-neutral-200">
          <Pagination
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            itemLabel="phòng"
            onPageChange={setPage}
            pageSize={pageSize}
          />
        </div>
      </div>

      {/* Modal tạo / sửa */}
      {modalOpen && (
        <RoomModal
          key={editing?.roomId ?? "create"}
          editing={editing}
          departments={departments}
          onClose={() => setModalOpen(false)}
          onSaved={fetchRooms}
        />
      )}

      {/* Modal xác nhận xoá */}
      <ConfirmModal
        open={!!deleteTarget}
        title="Xoá phòng"
        message={
          deleteTarget
            ? `Xác nhận xoá phòng "${deleteTarget.roomName}"? Thao tác không thể hoàn tác.`
            : ""
        }
        confirmLabel={deleting ? "Đang xoá..." : "Xác nhận xoá"}
        cancelLabel="Huỷ"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
