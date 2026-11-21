// Bảng danh sách bệnh nhân trong BookingsPage: giờ, mã, tên, dịch vụ, phòng, loại, trạng thái, thanh toán, thao tác
import { useNavigate } from "react-router-dom";
import { Clock, AlertTriangle, ArrowRight } from "lucide-react";
import type { BookingTaskResponse } from "../../../api/doctorBookingApi";
import TableSkeletonBody from "../../../components/ui/TableSkeletonBody";
import StatusBadge from "../../../components/ui/StatusBadge";
import { getBookingStatusLabel, getBookingStatusVariant } from "../../../utils/bookingUtils";
import { fmtTime, TYPE_MAP } from "./bookingsUtils";

// Badge cảnh báo dị ứng — hiển thị nổi bật khi allergyNote có giá trị
function AllergyBadge({ note }: { note: string | null }) {
  if (!note) return null;
  return (
    <span className="badge badge-warning inline-flex items-center gap-1 w-fit" title={note}>
      <AlertTriangle size={11} />
      Dị ứng
    </span>
  );
}

interface BookingsTableProps {
  tasks: BookingTaskResponse[];
  loading: boolean;
}

export default function BookingsTable({ tasks, loading }: BookingsTableProps) {
  const navigate = useNavigate();
  // Hiện skeleton khi đang load lần đầu (chưa có data) hoặc khi filter thay đổi và đang fetch lại
  const showSkeleton = loading;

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
          {showSkeleton && <TableSkeletonBody rows={8} cols={6} />}
          {!loading && tasks.length === 0 && (
            <tr>
              <td colSpan={6}>
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center mx-4 my-3">
                  <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
                    <Clock size={18} className="text-neutral-400" />
                  </div>
                  <p className="text-sm font-medium text-neutral-600">Không có bệnh nhân nào trong ngày này</p>
                  <p className="mt-1 text-xs text-neutral-400">Thử chọn ngày khác hoặc thay đổi bộ lọc</p>
                </div>
              </td>
            </tr>
          )}
          {tasks.map((task) => (
            <tr key={task.bookingId}>
              <td className="whitespace-nowrap">
                <p className="text-sm font-medium text-neutral-800">{fmtTime(task.startTime)} – {fmtTime(task.endTime)}</p>
                <p className="mt-1 text-xs text-neutral-400">{task.roomName ?? "Chưa xếp phòng"}</p>
              </td>
              <td className="text-center">
                {task.queueNumber != null ? (
                  <span className="badge badge-info">Số {task.queueNumber}</span>
                ) : (
                  <span className="text-neutral-300">—</span>
                )}
              </td>
              <td>
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium text-neutral-800">
                    {task.patientName}
                  </span>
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
                <StatusBadge
                  label={task.collectionFlow === "PRE_PROCEDURE" && task.paymentStatus === 1
                    && task.bookingStatus === 3
                    ? "Đã thanh toán, chờ thực hiện thủ thuật"
                    : getBookingStatusLabel(task.bookingStatus)}
                  variant={getBookingStatusVariant(task.bookingStatus)}
                />
              </td>
              <td className="text-right">
                <button
                  className="btn btn-secondary inline-flex items-center gap-1.5 text-xs py-1.5 px-3"
                  onClick={() => navigate(`/doctor/bookings/${task.bookingId}`)}
                >
                  Mở <ArrowRight size={13} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
