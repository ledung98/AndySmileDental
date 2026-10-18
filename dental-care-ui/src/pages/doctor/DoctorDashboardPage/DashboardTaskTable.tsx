// Bảng danh sách bệnh nhân hôm nay: giờ khám, tên, dịch vụ, loại, trạng thái, thao tác
import { useNavigate } from "react-router-dom";
import { Clock, AlertTriangle } from "lucide-react";
import type { BookingTaskResponse } from "../../../api/doctorBookingApi";
import { STATUS_MAP, TYPE_LABEL, fmtTime } from "./dashboardUtils";

interface DashboardTaskTableProps {
  tasks: BookingTaskResponse[];
  loading: boolean;
}

// Skeleton 1 dòng hiển thị trong lúc tải lần đầu
function TaskRowSkeleton() {
  return (
    <tr className="animate-pulse">
      {Array.from({ length: 6 }).map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 bg-neutral-100 rounded w-full" />
        </td>
      ))}
    </tr>
  );
}

export default function DashboardTaskTable({ tasks, loading }: DashboardTaskTableProps) {
  const navigate = useNavigate();
  const showSkeleton = loading && tasks.length === 0;

  return (
    <div className="card p-0 overflow-x-auto">
      <div className="px-5 pt-4 pb-2 text-sm font-medium text-neutral-700">
        Danh sách bệnh nhân hôm nay
      </div>
      <table className="data-table w-full">
        <thead>
          <tr>
            <th>Giờ khám</th>
            <th>Bệnh nhân</th>
            <th>Dịch vụ</th>
            <th>Loại</th>
            <th>Trạng thái</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {showSkeleton &&
            Array.from({ length: 5 }).map((_, i) => <TaskRowSkeleton key={i} />)}
          {!loading && tasks.length === 0 && (
            <tr>
              <td colSpan={6}>
                <div className="flex flex-col items-center justify-center py-8 text-neutral-400 space-y-2">
                  <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto">
                    <Clock size={20} />
                  </div>
                  <p className="text-sm">Hôm nay chưa có bệnh nhân nào</p>
                </div>
              </td>
            </tr>
          )}
          {tasks.map((t) => {
            const st = STATUS_MAP[t.bookingStatus] ?? { label: "Không rõ", cls: "badge" };
            return (
              <tr key={t.bookingId}>
                <td className="px-4 py-3 text-sm font-medium text-neutral-700 whitespace-nowrap">
                  {fmtTime(t.startTime)} – {fmtTime(t.endTime)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium text-neutral-800">{t.patientName}</span>
                    {t.allergyNote && (
                      <span
                        className="badge badge-warning inline-flex items-center gap-1 w-fit"
                        title={t.allergyNote}
                      >
                        <AlertTriangle size={11} />
                        Dị ứng
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-neutral-600">{t.serviceName}</td>
                <td className="px-4 py-3 text-xs text-neutral-500">
                  {TYPE_LABEL[t.bookingType] ?? "—"}
                </td>
                <td className="px-4 py-3">
                  <span className={st.cls}>{st.label}</span>
                </td>
                <td className="px-4 py-3">
                  <button
                    className="btn btn-secondary text-xs py-1 px-2"
                    onClick={() => navigate(`/doctor/bookings/${t.bookingId}`)}
                  >
                    Xem chi tiết
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
