// Tab "Yêu cầu thanh toán" — hiển thị danh sách ServiceOrder đang SENT, thu ngân bấm tạo hóa đơn
import SkeletonRow from "../../../../components/ui/SkeletonRow";
import Pagination from "../../../../components/ui/Pagination";
import { formatCurrency, formatDateTime } from "../../../../utils/formatUtils";
import { ClipboardList } from "lucide-react";
import type { ServiceOrderResponse } from "../../../../api/serviceOrderApi";

interface Props {
  orders: ServiceOrderResponse[];
  loading: boolean;
  totalElements: number;
  totalPages: number;
  page: number;
  pageSize: number;
  onPageChange: (p: number) => void;
  onPageSizeChange: (s: number) => void;
  onOpenModal: (order: ServiceOrderResponse) => void;
}

// Bảng danh sách phiếu chỉ định dịch vụ đang chờ thu ngân xử lý
export default function ServiceOrderTab({
  orders,
  loading,
  totalElements,
  totalPages,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onOpenModal,
}: Props) {
  return (
    <>
      <div className="card p-0 overflow-x-auto">
        <table className="data-table w-full">
          <thead>
            <tr>
              <th>Lịch hẹn</th>
              <th>Bệnh nhân</th>
              <th>Bác sĩ</th>
              <th>Tạm tính</th>
              <th>Thời gian gửi</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading &&
              Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} cols={6} />)}

            {!loading && orders.length === 0 && (
              <tr>
                <td colSpan={6} className="py-4">
                  <div className="rounded-2xl border border-dashed border-line bg-surface-subtle py-10 text-center mx-4">
                    <div className="w-10 h-10 rounded-full bg-surface-subtle flex items-center justify-center mx-auto mb-3">
                      <ClipboardList size={18} className="text-muted" />
                    </div>
                    <p className="text-sm font-medium text-muted">Không có yêu cầu thanh toán</p>
                    <p className="text-xs text-muted mt-1">Không có phiếu chỉ định nào đang chờ xử lý.</p>
                  </div>
                </td>
              </tr>
            )}

            {orders.map((order) => (
              <tr key={order.serviceOrderId}>
                <td>
                  <span className="font-medium text-brand text-xs">{order.bookingCode}</span>
                </td>
                <td>
                  <p className="text-sm font-medium text-ink">{order.patientName ?? "—"}</p>
                  <p className="text-xs text-muted">{order.patientPhone ?? ""}</p>
                </td>
                <td className="text-muted">{order.doctorName}</td>
                <td className="font-medium text-ink">
                  {formatCurrency(order.estimatedTotal)}
                </td>
                <td className="text-xs text-muted">
                  {formatDateTime(order.updatedAt)}
                </td>
                <td>
                  <button
                    className="btn btn-primary text-xs py-1.5 px-3"
                    onClick={() => onOpenModal(order)}
                  >
                    Tạo hóa đơn
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        totalElements={totalElements}
        itemLabel="yêu cầu"
        onPageChange={onPageChange}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
      />
    </>
  );
}
