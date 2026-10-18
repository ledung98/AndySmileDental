// Bảng danh sách khoa — hỗ trợ isInitialLoad để chống giật khi refetch
// isInitialLoad=true: hiện skeleton toàn bảng
// isInitialLoad=false + loading=true: giữ rows cũ mờ opacity-40, không xóa DOM
import TableSkeletonBody from "../../../../components/ui/TableSkeletonBody";
import RowActions from "../../../../components/ui/RowActions";
import type { DepartmentResponse } from "../../../../types/department";
import type { RowAction } from "../../../../components/ui/RowActions";
import { Building2 } from "lucide-react";

interface DepartmentTableProps {
  departments: DepartmentResponse[];
  loading: boolean;
  isInitialLoad: boolean;
  from: number;
  keyword: string;
  pageSize: number;
  onEdit: (dept: DepartmentResponse) => void;
  onToggleActive: (dept: DepartmentResponse) => void;
  onDelete: (dept: DepartmentResponse) => void;
  onAddFirst: () => void;
}

export default function DepartmentTable({
  departments,
  loading,
  isInitialLoad,
  from,
  keyword,
  pageSize,
  onEdit,
  onToggleActive,
  onDelete,
  onAddFirst,
}: DepartmentTableProps) {
  return (
    <div className="overflow-x-auto">
      <div
        className={`transition-opacity duration-200 ${
          !isInitialLoad && loading ? "opacity-40 pointer-events-none" : "opacity-100"
        }`}
      >
        <table className="data-table min-w-200">
          <thead>
            <tr>
              <th className="w-16 text-center">#</th>
              <th>Tên khoa</th>
              <th>Mô tả</th>
              <th className="w-44 text-center">Trạng thái</th>
              <th className="w-64 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {isInitialLoad ? (
              <TableSkeletonBody rows={Math.min(pageSize, 10)} cols={5} />
            ) : departments.length === 0 ? (
            <tr>
            <td colSpan={5} className="py-4">
            <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center mx-4">
              <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
              <Building2 size={18} className="text-neutral-400" />
            </div>
            <p className="text-sm font-medium text-neutral-600">
                {keyword
                  ? `Không tìm thấy khoa nào khớp với "“${keyword}”"`
                : "Chưa có khoa nào trong hệ thống"}
            </p>
            {!keyword && (
              <button onClick={onAddFirst} className="btn btn-primary mt-4">
              + Thêm khoa đầu tiên
              </button>
              )}
              </div>
              </td>
              </tr>
            ) : (
              departments.map((dept, i) => (
                <tr key={dept.departmentId}>
                  <td className="text-center text-neutral-400">{from + i}</td>
                  <td>
                    <div className="font-medium text-neutral-800">
                      {dept.departmentName}
                    </div>
                  </td>
                  <td className="text-neutral-500 max-w-xs truncate">
                    {dept.description ?? "—"}
                  </td>
                  <td className="text-center">
                    <span
                      className={`badge ${
                        dept.active ? "badge-success" : "badge-danger"
                      }`}
                    >
                      {dept.active ? "Đang hoạt động" : "Vô hiệu"}
                    </span>
                  </td>
                  <td>
                    <RowActions
                      actions={[
                        {
                          label: "Sửa",
                          onClick: () => onEdit(dept),
                        },
                        {
                          label: dept.active ? "Vô hiệu" : "Kích hoạt",
                          variant: dept.active ? "warning" : "primary",
                          onClick: () => onToggleActive(dept),
                        },
                        {
                          label: "Xoá",
                          variant: "danger",
                          onClick: () => onDelete(dept),
                        },
                      ] satisfies RowAction[]}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
