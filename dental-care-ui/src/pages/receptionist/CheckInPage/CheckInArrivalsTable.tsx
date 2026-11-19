import { ArrowLeftRight, ArrowRightLeft, Clock, UserCheck } from "lucide-react";
import type { BookingTaskResponse } from "../../../api/doctorBookingApi";
import StatusBadge from "../../../components/ui/StatusBadge";
import TableSkeletonBody from "../../../components/ui/TableSkeletonBody";
import { getBookingStatusLabel, getBookingStatusVariant } from "../../../utils/bookingUtils";
import { fmtTime, todayIso } from "./checkInPageUtils";

interface Props {
  bookings: BookingTaskResponse[];
  loading: boolean;
  initialLoad: boolean;
  submittingBookingId: string | null;
  highlightedBookingId: string | null;
  onCheckIn: (bookingId: string) => void;
  onTransfer: (booking: BookingTaskResponse) => void;
  onReschedule: (booking: BookingTaskResponse) => void;
}

// Đặt thông tin nhận diện và nút check-in cùng một hàng để lễ tân thao tác ngay.
export default function CheckInArrivalsTable({
  bookings,
  loading,
  initialLoad,
  submittingBookingId,
  highlightedBookingId,
  onCheckIn,
  onTransfer,
  onReschedule,
}: Props) {
  return (
    <div className="card overflow-x-auto p-0">
      <table className="data-table w-full">
        <thead>
          <tr>
            <th>Giờ khám</th>
            <th>Bệnh nhân</th>
            <th>Bác sĩ và phòng</th>
            <th>Trạng thái</th>
            <th className="text-right">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {initialLoad && loading && <TableSkeletonBody cols={5} rows={6} />}
          {!initialLoad && !loading && bookings.length === 0 && (
            <tr>
              <td colSpan={5}>
                <div className="mx-4 my-5 rounded-2xl border border-dashed border-neutral-200 bg-surface-subtle px-4 py-9 text-center">
                  <Clock size={20} className="mx-auto text-neutral-400" />
                  <p className="mt-2 text-sm font-medium text-neutral-700">Không tìm thấy lịch hẹn phù hợp</p>
                  <p className="mt-1 text-xs text-neutral-500">Thử tìm theo tên, mã ca khám hoặc đổi bộ lọc trạng thái.</p>
                </div>
              </td>
            </tr>
          )}
          {!initialLoad && bookings.map((booking) => {
            const isToday = booking.scheduledDate === todayIso();
            const isConfirmed = booking.bookingStatus === 1 && isToday;
            const canReschedule = booking.bookingStatus === 2 && isToday;
            const isSubmitting = submittingBookingId === booking.bookingId;
            return (
              <tr key={booking.bookingId} className={highlightedBookingId === booking.bookingId ? "bg-dental-50" : ""}>
                <td className="whitespace-nowrap font-medium text-neutral-700">
                  {fmtTime(booking.startTime)} – {fmtTime(booking.endTime)}
                  <p className="mt-1 text-xs font-normal text-neutral-500">{booking.bookingCode}</p>
                </td>
                <td>
                  <p className="font-medium text-neutral-900">{booking.patientName}</p>
                  <p className="mt-1 text-xs text-neutral-500">{booking.patientCode}{booking.patientPhone ? ` · ${booking.patientPhone}` : ""}</p>
                </td>
                <td>
                  <p className="text-sm text-neutral-700">{booking.doctorName ?? "Chưa xếp bác sĩ"}</p>
                  <p className="mt-1 text-xs text-neutral-500">{booking.roomName ?? "Chưa xếp phòng"}</p>
                </td>
                <td><StatusBadge label={getBookingStatusLabel(booking.bookingStatus)} variant={getBookingStatusVariant(booking.bookingStatus)} /></td>
                <td>
                  <div className="flex flex-wrap justify-end gap-2">
                    {isConfirmed && (
                      <>
                        <button type="button" className="btn btn-secondary btn-sm" disabled={isSubmitting} onClick={() => onTransfer(booking)}>
                          <ArrowRightLeft size={14} /> Chuyển bác sĩ
                        </button>
                        <button type="button" className="btn btn-primary btn-sm" disabled={isSubmitting} onClick={() => onCheckIn(booking.bookingId)}>
                          <UserCheck size={14} /> {isSubmitting ? "Đang xác nhận..." : "Xác nhận đã đến"}
                        </button>
                      </>
                    )}
                    {canReschedule && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => onReschedule(booking)}>
                        <ArrowLeftRight size={14} /> Dời lịch
                      </button>
                    )}
                    {!isConfirmed && !canReschedule && <span className="text-xs text-neutral-500">{booking.bookingStatus === 1 ? "Chỉ xác nhận đúng ngày khám" : "Đã xử lý"}</span>}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
