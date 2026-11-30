// Tab Lịch hẹn: toàn bộ booking của bệnh nhân với filter status, khoảng ngày, phân trang
import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { getPatientBookings, getPatientBookingsReceptionist } from "../../../../api/patientApi";
import type { AdminBookingItem } from "../../../../api/patientApi";
import { getErrorMessage } from "../../../../utils/errorUtils";
import StatusBadge from "../../../../components/ui/StatusBadge";
import { formatDate, formatTime, getBookingStatusVariant } from "../../../../utils/bookingUtils";
import useAutoLoad from "../../../../hooks/useAutoLoad";

const STATUS_OPTIONS = [
  { value: "", label: "Tất cả" },
  { value: "0", label: "Chờ xác nhận" },
  { value: "1", label: "Đã xác nhận" },
  { value: "2", label: "Đã check-in" },
  { value: "3", label: "Đang khám" },
  { value: "4", label: "Hoàn thành" },
  { value: "5", label: "Đã huỷ" },
  { value: "6", label: "Không đến" },
  { value: "7", label: "Chờ thanh toán" },
];

interface Props {
  patientId: string;
  navigate: ReturnType<typeof useNavigate>;
  basePath: string;
}

export default function AppointmentsTab({ patientId, navigate, basePath }: Props) {
  const [bookings, setBookings] = useState<AdminBookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(0);
  const [filterStatus, setFilterStatus] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const loadBookings = useCallback(async () => {
    setLoading(true);
    const apiFn = basePath === "/receptionist" ? getPatientBookingsReceptionist : getPatientBookings;
    try {
      const params: { page: number; size: number; status?: number; fromDate?: string; toDate?: string } = {
        page,
        size: 15,
      };
      if (filterStatus !== "") params.status = Number(filterStatus);
      if (fromDate) params.fromDate = fromDate;
      if (toDate) params.toDate = toDate;
      const res = await apiFn(patientId, params);
      setBookings(res.data.data.content);
      setTotalPages(res.data.data.totalPages);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải danh sách lịch hẹn"));
    } finally {
      setLoading(false);
    }
  }, [patientId, page, filterStatus, fromDate, toDate, basePath]);

  useAutoLoad(loadBookings);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <select
          className="form-input text-sm"
          value={filterStatus}
          onChange={(e) => { setFilterStatus(e.target.value); setPage(0); }}
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <input
          type="date"
          className="form-input text-sm"
          value={fromDate}
          onChange={(e) => { setFromDate(e.target.value); setPage(0); }}
        />
        <input
          type="date"
          className="form-input text-sm"
          value={toDate}
          onChange={(e) => { setToDate(e.target.value); setPage(0); }}
        />
        {(filterStatus || fromDate || toDate) && (
          <button
            className="btn btn-secondary text-sm"
            onClick={() => { setFilterStatus(""); setFromDate(""); setToDate(""); setPage(0); }}
          >
            Xoá bộ lọc
          </button>
        )}
      </div>

      {loading ? (
        <div className="space-y-2 animate-pulse">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-10 bg-neutral-100 rounded" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="card py-12 text-center text-neutral-400 text-sm">Không có lịch hẹn nào</div>
      ) : (
        <div className="card overflow-hidden">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã lịch hẹn</th>
                <th>Ngày</th>
                <th>Giờ</th>
                <th>Bác sĩ</th>
                <th>Dịch vụ</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => (
                <tr
                  key={b.bookingId}
                  className="cursor-pointer hover:bg-neutral-50"
                  onClick={() => navigate(`${basePath}/patients/${patientId}/bookings/${b.bookingId}`)}
                >
                  <td className="font-mono text-xs text-neutral-500">{b.bookingCode}</td>
                  <td>{formatDate(b.workDate)}</td>
                  <td>
                    {b.startTime ? `${formatTime(b.startTime)} - ${formatTime(b.endTime)}` : "—"}
                  </td>
                  <td>{b.doctorName ?? "—"}</td>
                  <td>{b.serviceName ?? "—"}</td>
                  <td>
                    <StatusBadge
                      label={b.bookingStatusLabel}
                      variant={getBookingStatusVariant(b.bookingStatus)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <button
            className="btn btn-secondary btn-sm"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            Trước
          </button>
          <span className="text-sm text-neutral-500 self-center">
            Trang {page + 1} / {totalPages}
          </span>
          <button
            className="btn btn-secondary btn-sm"
            disabled={page >= totalPages - 1}
            onClick={() => setPage(page + 1)}
          >
            Sau
          </button>
        </div>
      )}
    </div>
  );
}
