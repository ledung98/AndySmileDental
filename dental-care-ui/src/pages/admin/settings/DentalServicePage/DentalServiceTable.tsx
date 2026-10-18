// Bảng danh sách dịch vụ nha khoa — hỗ trợ isInitialLoad để chống giật khi refetch
// isInitialLoad=true: hiện skeleton toàn bảng
// isInitialLoad=false + loading=true: giữ rows cũ mờ opacity-40, không xóa DOM
import TableSkeletonBody from "../../../../components/ui/TableSkeletonBody";
import RowActions from "../../../../components/ui/RowActions";
import { SERVICE_TYPE_LABELS } from "../../../../types/dentalService";
import { formatCurrency } from "../../../../utils/formatUtils";
import type { DentalServiceResponse } from "../../../../types/dentalService";
import { Stethoscope } from "lucide-react";

interface DentalServiceTableProps {
  services: DentalServiceResponse[];
  loading: boolean;
  isInitialLoad: boolean;
  page: number;
  pageSize: number;
  onEdit: (svc: DentalServiceResponse) => void;
  onToggleActive: (svc: DentalServiceResponse) => void;
  onDelete: (svc: DentalServiceResponse) => void;
}

export default function DentalServiceTable({
  services,
  loading,
  isInitialLoad,
  page,
  pageSize,
  onEdit,
  onToggleActive,
  onDelete,
}: DentalServiceTableProps) {
  return (
    <div className="overflow-x-auto">
      <div
        className={`transition-opacity duration-200 ${
          !isInitialLoad && loading ? "opacity-40 pointer-events-none" : "opacity-100"
        }`}
      >
        <table className="data-table min-w-240">
          <thead>
            <tr>
              <th className="w-16">#</th>
              <th>Tên dịch vụ</th>
              <th>Khoa</th>
              <th>Loại</th>
              <th>Giá</th>
              <th>Thời gian</th>
              <th className="w-44">Trạng thái</th>
              <th className="w-64 text-right">Thao tác</th>
            </tr>
          </thead>
          {isInitialLoad ? (
            <tbody><TableSkeletonBody rows={5} cols={8} /></tbody>
          ) : (
            <tbody>
              {services.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-4">
                    <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center mx-4">
                      <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
                        <Stethoscope size={18} className="text-neutral-400" />
                      </div>
                      <p className="text-sm font-medium text-neutral-600">Chưa có dịch vụ nào</p>
                      <p className="text-xs text-neutral-400 mt-1">Thêm dịch vụ đầu tiên để bắt đầu quản lý.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                services.map((svc, i) => (
                  <tr key={svc.serviceId}>
                    <td className="text-neutral-400">{page * pageSize + i + 1}</td>
                    <td>
                      <div className="font-medium text-neutral-800">{svc.serviceName}</div>
                    </td>
                    <td>{svc.departmentName}</td>
                    <td>
                      <span className="badge badge-info">
                        {SERVICE_TYPE_LABELS[svc.serviceType]}
                      </span>
                    </td>
                    <td className="font-medium text-neutral-700 whitespace-nowrap">
                      {formatCurrency(svc.price)}
                    </td>
                    <td className="text-neutral-500">{svc.durationMinutes} phút</td>
                    <td>
                      <span
                        className={`badge ${
                          svc.active
                            ? "badge-success"
                            : "bg-neutral-100 text-neutral-500"
                        }`}
                      >
                        {svc.active ? "Đang hoạt động" : "Vô hiệu"}
                      </span>
                    </td>
                    <td>
                      <RowActions
                        actions={[
                          { label: "Sửa", onClick: () => onEdit(svc) },
                          {
                            label: svc.active ? "Vô hiệu" : "Kích hoạt",
                            variant: svc.active ? "warning" : "primary",
                            onClick: () => onToggleActive(svc),
                          },
                          {
                            label: "Xoá",
                            variant: "danger",
                            onClick: () => onDelete(svc),
                          },
                        ]}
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
