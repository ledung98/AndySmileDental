// Bảng danh sách phòng khám — hỗ trợ isInitialLoad để chống giật khi refetch
// isInitialLoad=true: hiện skeleton toàn bảng
// isInitialLoad=false + loading=true: giữ rows cũ mờ opacity-40, không xóa DOM
import TableSkeletonBody from "../../../../components/ui/TableSkeletonBody";
import RowActions from "../../../../components/ui/RowActions";
import type { RoomResponse } from "../../../../types/room";
import type { RowAction } from "../../../../components/ui/RowActions";

interface RoomTableProps {
  rooms: RoomResponse[];
  loading: boolean;
  isInitialLoad: boolean;
  page: number;
  pageSize: number;
  onEdit: (room: RoomResponse) => void;
  onToggleActive: (room: RoomResponse) => void;
  onDelete: (room: RoomResponse) => void;
  onAddFirst: () => void;
}

export default function RoomTable({
  rooms,
  loading,
  isInitialLoad,
  page,
  pageSize,
  onEdit,
  onToggleActive,
  onDelete,
  onAddFirst,
}: RoomTableProps) {
  return (
    <div className="overflow-x-auto">
      <div
        className={`transition-opacity duration-200 ${
          !isInitialLoad && loading ? "opacity-40 pointer-events-none" : "opacity-100"
        }`}
      >
        <table className="data-table min-w-225">
          <thead>
            <tr>
              <th className="w-16">#</th>
              <th>Tên phòng</th>
              <th>Khoa</th>
              <th>Mô tả</th>
              <th className="w-44">Trạng thái</th>
              <th className="w-64 text-right">Thao tác</th>
            </tr>
          </thead>
          {isInitialLoad ? (
            <tbody><TableSkeletonBody rows={Math.min(pageSize, 10)} cols={6} /></tbody>
          ) : (
            <tbody>
              {rooms.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-20">
                    <div className="flex flex-col items-center justify-center text-center">
                      <div className="w-16 h-16 rounded-full bg-neutral-100 mb-4" />
                      <h3 className="text-sm font-medium text-neutral-700">
                        Không có dữ liệu
                      </h3>
                      <p className="text-sm text-neutral-400 mt-1">
                        Chưa có phòng nào được tạo
                      </p>
                      <button onClick={onAddFirst} className="btn btn-primary mt-5">
                        + Thêm phòng đầu tiên
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                rooms.map((room, i) => (
                  <tr key={room.roomId}>
                    <td className="text-neutral-400">{page * pageSize + i + 1}</td>
                    <td>
                      <div className="font-medium text-neutral-800">{room.roomName}</div>
                    </td>
                    <td>{room.departmentName}</td>
                    <td className="max-w-xs truncate">{room.description ?? "—"}</td>
                    <td>
                      <span
                        className={`badge ${
                          room.active
                            ? "badge-success"
                            : "bg-neutral-100 text-neutral-500"
                        }`}
                      >
                        {room.active ? "Đang hoạt động" : "Vô hiệu"}
                      </span>
                    </td>
                    <td>
                      <RowActions
                        actions={[
                          {
                            label: "Sửa",
                            onClick: () => onEdit(room),
                          },
                          {
                            label: room.active ? "Vô hiệu" : "Kích hoạt",
                            variant: room.active ? "warning" : "primary",
                            onClick: () => onToggleActive(room),
                          },
                          {
                            label: "Xoá",
                            variant: "danger",
                            onClick: () => onDelete(room),
                          },
                        ] satisfies RowAction[]}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          )}
        </table>
      </div>
    </div>
  );
}
