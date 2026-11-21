// Bảng danh sách booking: skeleton, empty state, rows và phân trang
import type { BookingItem } from "../../../../types/booking";
import { CalendarDays } from "lucide-react";
import { useNavigate } from "react-router-dom";
import TableSkeletonBody from "../../../../components/ui/TableSkeletonBody";
import Pagination from "../../../../components/ui/Pagination";
import StatusBadge from "../../../../components/ui/StatusBadge";
import {
  getStatusVariant,
  getPaymentVariant,
  canCancel,
  formatDate,
  formatTime,
  formatCompactBookingCode,
} from "./bookingManagementUtils";

interface BookingTableProps {
  loading: boolean;
  isInitialLoad: boolean;
  bookings: BookingItem[];
  pageSize: number;
  currentPage: number;
  totalPages: number;
  totalElements: number;
  onRowClick: (booking: BookingItem) => void;
  onOpenCancel: (booking: BookingItem) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onReset: () => void;
}

export default function BookingTable({
  loading,
  isInitialLoad,
  bookings,
  pageSize,
  currentPage,
  totalPages,
  totalElements,
  onRowClick,
  onOpenCancel,
  onPageChange,
  onReset,
}: BookingTableProps) {
  const navigate = useNavigate();

  // Kiểm tra booking hoàn thành khám nhưng chưa thanh toán — cần điều hướng thu ngân
  function needsPayment(booking: BookingItem): boolean {
    return booking.bookingStatus === 7 && booking.paymentStatus === 0;
  }

  return (
    <div className="card p-0 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Mã lịch hẹn</th>
              <th>Bệnh nhân</th>
              <th>Ngày &amp; Giờ khám</th>
              <th>Trạng thái</th>
              <th>Thanh toán</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          {/* tbody riêng để transition opacity không làm layout jump */}
          <tbody
            className={
              !isInitialLoad && loading
                ? "opacity-50 pointer-events-none transition-opacity duration-200"
                : "transition-opacity duration-200"
            }
          >
            {/* Lần đầu load: hiện skeleton */}
            {isInitialLoad && loading && (
              <TableSkeletonBody rows={Math.min(pageSize, 10)} cols={6} />
            )}

            {/* Không có data sau khi đã load xong */}
            {!isInitialLoad && bookings.length === 0 && !loading && (
              <tr>
                <td colSpan={6}>
                  <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center mx-4 my-4">
                    <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
                      <CalendarDays size={18} className="text-neutral-400" />
                    </div>
                    <p className="text-sm font-medium text-neutral-600">
                      Không tìm thấy lịch hẹn nào
                    </p>
                    <p className="text-xs text-neutral-400 mt-1">
                      Thử thay đổi bộ lọc hoặc từ khoá tìm kiếm
                    </p>
                    <button onClick={onReset} className="btn btn-secondary btn-sm mt-4">
                      Khôi phục bộ lọc
                    </button>
                  </div>
                </td>
              </tr>
            )}

            {/* Rows data — hiện kể cả khi đang reload (mờ bởi tbody opacity) */}
            {!isInitialLoad &&
              bookings.map((booking) => (
                <tr
                  key={booking.bookingId}
                  className="cursor-pointer transition-colors duration-150 hover:bg-surface-subtle"
                  onClick={() => onRowClick(booking)}
                >
                  <td>
                    <span
                      className="whitespace-nowrap font-medium text-dental-700 text-xs"
                      title={booking.bookingCode}
                    >
                      {formatCompactBookingCode(booking.bookingCode)}
                    </span>
                  </td>
                  <td>
                    <p className="font-medium text-neutral-800 text-sm">
                      {booking.patientName || "—"}
                    </p>
                    <p className="text-xs text-neutral-400">
                      {booking.patientPhone || "—"}
                    </p>
                  </td>
                  <td>
                    <p className="text-sm text-neutral-800">
                      {booking.workDate ? formatDate(booking.workDate) : "—"}
                    </p>
                    {booking.startTime && (
                      <p className="text-xs text-neutral-400">
                        {formatTime(booking.startTime)} –{" "}
                        {formatTime(booking.endTime)}
                      </p>
                    )}
                  </td>
                  <td>
                    <StatusBadge
                      label={booking.bookingStatusLabel || "—"}
                      variant={getStatusVariant(booking.bookingStatus)}
                    />
                  </td>
                  <td>
                    <StatusBadge
                      label={booking.paymentStatusLabel || "—"}
                      variant={getPaymentVariant(booking.paymentStatus)}
                    />
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="flex gap-1.5 flex-wrap">
                      <button
                        onClick={() => onRowClick(booking)}
                        className="btn btn-secondary btn-sm"
                      >
                        Chi tiết
                      </button>
                      {canCancel(booking.bookingStatus) && (
                        <button
                          onClick={() => onOpenCancel(booking)}
                          className="btn btn-danger btn-sm"
                        >
                          Huỷ
                        </button>
                      )}
                      {needsPayment(booking) && (
                        <button
                          onClick={() => navigate("/admin/cashier")}
                          className="btn btn-primary btn-sm"
                        >
                          Thu ngân
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {/* Phân trang — không truyền onPageSizeChange vì PageSizeSelect đứng độc lập bên ngoài */}
      {!isInitialLoad && (
        <div className="px-4 py-3 border-t border-neutral-200">
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            totalElements={totalElements}
            itemLabel="lịch hẹn"
            onPageChange={onPageChange}
            pageSize={pageSize}
          />
        </div>
      )}
    </div>
  );
}
