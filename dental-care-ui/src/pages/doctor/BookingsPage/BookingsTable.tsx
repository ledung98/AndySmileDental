// Bảng danh sách bệnh nhân trong BookingsPage: giờ, số hàng đợi, bệnh nhân, nội dung khám, tiến trình, thao tác
import { useNavigate } from "react-router-dom";
import { Clock, AlertTriangle, ArrowRight } from "lucide-react";
import type { BookingTaskResponse } from "../../../api/doctorBookingApi";
import TableSkeletonBody from "../../../components/ui/TableSkeletonBody";
import StatusBadge from "../../../components/ui/StatusBadge";
import { getBookingStatusLabel, getBookingStatusVariant } from "../../../utils/bookingUtils";
import { fmtTime, TYPE_MAP } from "./bookingsUtils";

// Badge cảnh báo dị ứng, hiển thị nổi bật khi allergyNote có giá trị
function AllergyBadge({ note }: { note: string | null }) {
  if (!note) return null;
  return (
    <span className="badge badge-warning inline-flex items-center gap-1 w-fit" title={note}>
      <AlertTriangle size={11} aria-hidden="true" />
      Dị ứng
    </span>
  );
}

// Giờ hiện tại dạng HH:mm:ss để so với giờ bắt đầu khung khám
const nowClock = () => new Date().toTimeString().slice(0, 8);

// Nhãn tiến trình: chữ trung tính vì bệnh nhân có thể nhìn thấy màn hình của bác sĩ
function progressOf(task: BookingTaskResponse, isToday: boolean) {
  if (task.bookingStatus === 7 && task.clinicalCompletedAt == null) {
    return { label: "Đang ở quầy", variant: "warning" as const };
  }
  if (task.bookingStatus === 3 && task.collectionFlow === "PRE_PROCEDURE" && task.paymentStatus === 1) {
    return { label: "Đã thanh toán, chờ thủ thuật", variant: "success" as const };
  }
  // Người check-in sớm của khung sau vẫn nhận được khi còn giường trống
  if (task.bookingStatus === 2 && isToday && task.startTime > nowClock()) {
    return { label: "Đến sớm, nhận được khi còn giường", variant: "info" as const };
  }
  return { label: getBookingStatusLabel(task.bookingStatus), variant: getBookingStatusVariant(task.bookingStatus) };
}

interface BookingsTableProps {
  tasks: BookingTaskResponse[];
  loading: boolean;
  isToday: boolean;
  acceptingId: string | null;
  onAccept: (bookingId: string) => void;
  emptyTitle?: string;
  emptyHint?: string;
}

export default function BookingsTable({ tasks, loading, isToday, acceptingId, onAccept, emptyTitle, emptyHint }: BookingsTableProps) {
  const navigate = useNavigate();

  return (
    <div className="card p-0 overflow-x-auto">
      <table className="data-table w-full">
        <thead>
          <tr>
            <th>Khung giờ</th>
            <th>Hàng đợi</th>
            <th>Bệnh nhân</th>
            <th>Nội dung khám</th>
            <th>Tiến trình</th>
            <th className="text-right">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {loading && <TableSkeletonBody rows={8} cols={6} />}
          {!loading && tasks.length === 0 && (
            <tr>
              <td colSpan={6}>
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center mx-4 my-3">
                  <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
                    <Clock size={18} className="text-neutral-400" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-medium text-neutral-600">{emptyTitle ?? "Không có bệnh nhân nào trong ngày này"}</p>
                  <p className="mt-1 text-xs text-neutral-400">{emptyHint ?? "Thử chọn ngày khác hoặc thay đổi bộ lọc"}</p>
                </div>
              </td>
            </tr>
          )}
          {!loading && tasks.map((task) => {
            const progress = progressOf(task, isToday);
            const canAccept = task.bookingStatus === 2 && isToday;
            return (
              <tr key={task.bookingId}>
                <td className="whitespace-nowrap">
                  <p className="text-sm font-medium text-neutral-800">{fmtTime(task.startTime)} đến {fmtTime(task.endTime)}</p>
                  <p className="mt-1 text-xs text-neutral-400">{task.roomName ?? "Chưa xếp phòng"}</p>
                </td>
                <td className="text-center">
                  {task.queueNumber != null ? (
                    <span className="badge badge-info">Số {task.queueNumber}</span>
                  ) : (
                    <span className="text-neutral-300" aria-label="Chưa có số">·</span>
                  )}
                </td>
                <td>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium text-neutral-800">{task.patientName}</span>
                    <span className="text-xs text-neutral-400">
                      {task.patientCode}
                      {task.patientPhone ? ` · ${task.patientPhone}` : ""}
                    </span>
                    <AllergyBadge note={task.allergyNote} />
                  </div>
                </td>
                <td>
                  <p className="text-sm text-neutral-700">{task.serviceName}</p>
                  <p className="mt-1 text-xs text-neutral-400">{TYPE_MAP[task.bookingType] ?? "Lịch khám"} · {task.bookingCode}</p>
                </td>
                <td>
                  <StatusBadge label={progress.label} variant={progress.variant} />
                </td>
                <td className="text-right">
                  <div className="inline-flex items-center gap-2">
                    {canAccept && (
                      <button
                        type="button"
                        className="btn btn-primary text-xs py-1.5 px-3"
                        disabled={acceptingId != null}
                        onClick={() => onAccept(task.bookingId)}
                        aria-label={`Tiếp nhận ${task.patientName}`}
                      >
                        {acceptingId === task.bookingId ? "Đang tiếp nhận..." : "Tiếp nhận"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-secondary inline-flex items-center gap-1.5 text-xs py-1.5 px-3"
                      onClick={() => navigate(`/doctor/bookings/${task.bookingId}`)}
                      aria-label={`Mở ca của ${task.patientName}`}
                    >
                      Mở <ArrowRight size={13} aria-hidden="true" />
                    </button>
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
