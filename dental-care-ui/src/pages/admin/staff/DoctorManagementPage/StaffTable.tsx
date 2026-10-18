// Bảng danh sách nhân viên — hỗ trợ isInitialLoad để chống giật khi refetch
// isInitialLoad=true: hiện skeleton toàn bảng
// isInitialLoad=false + loading=true: giữ rows cũ mờ opacity-40, không xóa DOM
import { useNavigate } from "react-router-dom";
import { Users } from "lucide-react";
import TableSkeletonBody from "../../../../components/ui/TableSkeletonBody";
import StatusBadge from "../../../../components/ui/StatusBadge";
import RowActions from "../../../../components/ui/RowActions";
import type { StaffResponse } from "../../../../api/staffApi";

interface StaffTableProps {
  isDoctor: boolean;
  items: StaffResponse[];
  loading: boolean;
  isInitialLoad: boolean;
  urlPage: number;
  urlSize: number;
  tabLabel: string;
  onEdit: (doc: StaffResponse) => void;
  onToggleActive: (doc: StaffResponse) => void;
  onToggleLock: (doc: StaffResponse) => void;
}

export default function StaffTable({
  isDoctor,
  items,
  loading,
  isInitialLoad,
  urlPage,
  urlSize,
  tabLabel,
  onEdit,
  onToggleActive,
  onToggleLock,
}: StaffTableProps) {
  const navigate = useNavigate();
  const colCount = isDoctor ? 8 : 7;

  return (
    <div className="card overflow-visible">
      <div
        className={`transition-opacity duration-200 ${
          !isInitialLoad && loading ? "opacity-40 pointer-events-none" : "opacity-100"
        }`}
      >
        <table className="data-table">
          <thead>
            <tr>
              <th className="w-16 text-center">STT</th>
              <th>Họ và tên</th>
              {isDoctor ? (
                <>
                  <th>Chuyên khoa</th>
                  <th>Số điện thoại</th>
                  <th>Học vị</th>
                </>
              ) : (
                <>
                  <th>Số điện thoại</th>
                  <th>Email</th>
                </>
              )}
              <th className="text-center">Trạng thái</th>
              <th className="text-center">Tài khoản</th>
              <th className="text-center">Hành động</th>
            </tr>
          </thead>
          {isInitialLoad ? (
            <tbody><TableSkeletonBody rows={Math.min(urlSize, 10)} cols={colCount} /></tbody>
          ) : (
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={colCount} className="py-4 px-4">
                  <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center">
                    <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
                      <Users size={18} className="text-neutral-400" />
                    </div>
                    <p className="text-sm font-medium text-neutral-600">
                      Không tìm thấy {tabLabel.toLowerCase()} nào
                    </p>
                    <p className="text-xs text-neutral-400 mt-1">
                      Thử thay đổi bộ lọc hoặc thêm {tabLabel.toLowerCase()} mới
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              items.map((doc, index) => {
                const stt = urlPage * urlSize + index + 1;
                return (
                  <tr
                    key={doc.staffId}
                    onClick={() =>
                      navigate(
                        `/admin/${isDoctor ? "doctors" : "staff"}/${doc.staffId}`
                      )
                    }
                    className="cursor-pointer hover:bg-neutral-50 transition-colors"
                  >
                    <td className="text-center font-medium text-neutral-400">{stt}</td>
                    <td>
                      <div className="flex items-center gap-3">
                        {doc.avatarUrl ? (
                          <img
                            src={doc.avatarUrl}
                            className="w-9 h-9 rounded-full object-cover shrink-0"
                            alt="avatar"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 text-sm font-semibold shrink-0">
                            {doc.fullName.charAt(0)}
                          </div>
                        )}
                        <div className="flex flex-col">
                          <span className="font-semibold text-neutral-900">
                            {doc.fullName}
                          </span>
                          {doc.headOfDepartment && (
                            <span className="badge badge-warning self-start mt-1 text-[10px] px-1.5 py-0">
                              Trưởng khoa
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    {isDoctor ? (
                      <>
                        <td>{doc.departmentName ?? "—"}</td>
                        <td>{doc.phoneNumber}</td>
                        <td>{doc.degreeName ?? "—"}</td>
                      </>
                    ) : (
                      <>
                        <td>{doc.phoneNumber}</td>
                        <td>{doc.email ?? "—"}</td>
                      </>
                    )}
                    <td className="text-center">
                      <StatusBadge
                        label={doc.active ? "Hoạt động" : "Vô hiệu"}
                        variant={doc.active ? "success" : "neutral"}
                      />
                    </td>
                    <td className="text-center">
                      <StatusBadge
                        label={doc.accountLocked ? "Khoá" : "Mở"}
                        variant={doc.accountLocked ? "danger" : "success"}
                      />
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <RowActions
                        mode="dropdown"
                        actions={[
                          {
                            label: "Chi tiết",
                            variant: "secondary",
                            onClick: () =>
                              navigate(
                                `/admin/${isDoctor ? "doctors" : "staff"}/${doc.staffId}`
                              ),
                          },
                          {
                            label: "Sửa",
                            variant: "primary",
                            onClick: () => onEdit(doc),
                          },
                          {
                            label: doc.active ? "Vô hiệu" : "Kích hoạt",
                            variant: doc.active ? "warning" : "secondary",
                            onClick: () => onToggleActive(doc),
                          },
                          {
                            label: doc.accountLocked ? "Mở khoá" : "Khoá TK",
                            variant: doc.accountLocked ? "secondary" : "danger",
                            onClick: () => onToggleLock(doc),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          )}
        </table>
      </div>
    </div>
  );
}
