// Tab Lịch sử khám: chỉ các booking đã DONE (bệnh nhân thực sự đến khám và thanh toán xong)
import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { getPatientBookings, getPatientBookingsReceptionist } from "../../../../api/patientApi";
import type { AdminBookingItem } from "../../../../api/patientApi";
import { getErrorMessage } from "../../../../utils/errorUtils";
import { formatDate } from "../../../../utils/bookingUtils";
import useAutoLoad from "../../../../hooks/useAutoLoad";

interface Props {
  patientId: string;
  navigate: ReturnType<typeof useNavigate>;
  basePath: string;
}

export default function MedicalHistoryTab({ patientId, navigate, basePath }: Props) {
  const [bookings, setBookings] = useState<AdminBookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(0);

  // Chỉ lấy booking có status=4 (DONE) — là các ca bệnh nhân đã thực sự đến khám
  const loadHistory = useCallback(async () => {
    setLoading(true);
    const apiFn = basePath === "/receptionist" ? getPatientBookingsReceptionist : getPatientBookings;
    try {
      const res = await apiFn(patientId, { status: 4, page, size: 15 });
      setBookings(res.data.data.content);
      setTotalPages(res.data.data.totalPages);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải lịch sử khám"));
    } finally {
      setLoading(false);
    }
  }, [patientId, page, basePath]);

  useAutoLoad(loadHistory);

  return (
    <div className="space-y-4">
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 bg-neutral-100 rounded-xl" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="card py-12 text-center text-neutral-400 text-sm">Chưa có lần khám nào</div>
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <div key={b.bookingId} className="card p-4 space-y-2">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-medium text-sm text-neutral-800">{formatDate(b.workDate)}</p>
                  <p className="text-xs text-neutral-500 mt-0.5">{b.doctorName ?? "—"}</p>
                </div>
                <span className="badge badge-success text-xs">{b.bookingStatusLabel}</span>
              </div>
              <div className="text-sm text-neutral-600">
                <span className="text-neutral-400">Dịch vụ:</span> {b.serviceName ?? "—"}
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => navigate(`${basePath}/patients/${patientId}/bookings/${b.bookingId}`)}
              >
                Xem chi tiết
              </button>
            </div>
          ))}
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
