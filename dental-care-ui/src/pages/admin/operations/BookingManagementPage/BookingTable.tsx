// Bảng danh sách booking: skeleton, empty state, rows và phân trang
import type { BookingItem } from "../../../../types/booking";
import { CalendarDays } from "lucide-react";
import TableSkeletonBody from "../../../../components/ui/TableSkeletonBody";
import Pagination from "../../../../components/ui/Pagination";
import StatusBadge from "../../../../components/ui/StatusBadge";
import {
  getStatusVariant,
  getPaymentVariant,
  canCancel,
  formatDate,
  formatTime,
} from "./bookingManagementUtils";

interface BookingTableProps {
  loading: boolean;
  isInitialLoad: boolean;
  bookings: BookingItem[];
  pageSize: number;
  currentPage: number;
  totalPages: number;
  totalElements: number;
  markingPaid: boolean;
  onRowClick: (booking: BookingItem) => void;
  onOpenCancel: (booking: BookingItem) => void;
  onMarkPaid: (bookingId: string) => void;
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
  markingPaid,
  onRowClick,
  onOpenCancel,
  onMarkPaid,
  onPageChange,
  onReset,
}: BookingTableProps) {
  return (
    <div className="card p-0 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Mã lịch hẹn</th>
              <th>Bệnh nhân</th>
              <th>Ngày & Giờ khám</th>
              <th>Trạng thái</th>
              <th>Thanh toán</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {/* Lần đầu load: hiện skeleton */}
            {isInitialLoad && loading && (
              <TableSkeletonBody rows={Math.min(pageSize, 10)} cols={6} />
            )}

            {/* Đã có data: giữ rows cũ, mờ khi đang reload — tránh giật DOM */}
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
                    <button onClick={onReset} className="btn btn-secondary text-xs mt-4">
                      Khôi phục bộ lọc
                    </button>
                  </div>
                </td>
              </tr>
            )}

            {!isInitialLoad &&
              bookings.map((booking) => (
                <tr
                  key={booking.bookingId}
                  className={`cursor-pointer transition-opacity duration-200 ${
                    loading ? "opacity-40" : "opacity-100"
                  }`}
                  onClick={() => onRowClick(booking)}
                >
                  <td>
                    <span className="font-medium text-dental-700 text-xs">
                      {booking.bookingCode}
                    </span>
                  </td>
                  <td>
                    <p className="font-medium text-neutral-800 text-sm">
                      {booking.patientName}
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
                      label={booking.bookingStatusLabel}
                      variant={getStatusVariant(booking.bookingStatus)}
                    />
                  </td>
                  <td>
                    <StatusBadge
                      label={booking.paymentStatusLabel}
                      variant={getPaymentVariant(booking.paymentStatus)}
                    />
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="flex gap-1.5">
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
                      {booking.paymentStatus === 0 &&
                        booking.bookingStatus === 4 && (
                          <button
                            onClick={() => onMarkPaid(booking.bookingId)}
                            disabled={markingPaid}
                            className="btn btn-primary btn-sm disabled:opacity-60"
                          >
                            Đã thanh toán
                          </button>
                        )}
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {/* Phân trang — không truyền onPageSizeChange vì PageSizeSelect đã đứng độc lập bên ngoài */}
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
