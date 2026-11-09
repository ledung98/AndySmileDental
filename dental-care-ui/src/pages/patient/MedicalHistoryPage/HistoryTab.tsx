import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Stethoscope, ChevronLeft, ChevronRight } from "lucide-react";
import { getMyBookings } from "../../../api/bookingPublicApi";
import type { BookingResult } from "../../../api/bookingPublicApi";
import { getErrorMessage } from "../../../utils/errorUtils";

const PAGE_SIZE = 10;

const fmtDate = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("vi-VN");
};

const fmtTime = (t?: string): string => t?.slice(0, 5) ?? "—";

// Skeleton một dòng trong bảng lịch sử khám
function RowSkeleton() {
  return (
    <tr className="animate-pulse">
      {Array.from({ length: 5 }).map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 bg-neutral-100 rounded w-full" />
        </td>
      ))}
    </tr>
  );
}

// Tab lịch sử khám: hiển thị danh sách booking DONE, phân trang, nút "Xem phiếu khám"
export default function HistoryTab() {
  const navigate = useNavigate();
  const [bookings, setBookings]           = useState<BookingResult[]>([]);
  const [page, setPage]                   = useState(0);
  const [totalPages, setTotalPages]       = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading]             = useState(true);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getMyBookings({ status: 4, page, size: PAGE_SIZE });
      const d = res.data.data;
      setBookings(d.content);
      setTotalPages(d.totalPages);
      setTotalElements(d.totalElements);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải lịch sử khám"));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { fetchBookings(); }, [fetchBookings]);

  const showSkeleton = loading && bookings.length === 0;

  return (
    <div className="space-y-4">
      <p className="text-sm text-neutral-500">{totalElements} lần khám đã hoàn thành</p>

      <div className="card p-0 overflow-x-auto">
        <table className="data-table w-full">
          <thead>
            <tr>
              <th>Ngày khám</th>
              <th>Mã lịch hẹn</th>
              <th>Dịch vụ</th>
              <th>Bác sĩ</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {showSkeleton && Array.from({ length: 5 }).map((_, i) => <RowSkeleton key={i} />)}
            {!loading && bookings.length === 0 && (
              <tr>
                <td colSpan={5} className="py-16 text-center text-sm text-neutral-400">
                  <Stethoscope size={32} className="mx-auto mb-2 opacity-30" />
                  Chưa có lần khám nào hoàn thành
                </td>
              </tr>
            )}
            {bookings.map(b => (
              <tr key={b.bookingId}>
                <td className="px-4 py-3 text-sm font-medium text-neutral-700 whitespace-nowrap">
                  {fmtDate(b.workDate)}
                  <div className="text-xs text-neutral-400">
                    {fmtTime(b.startTime)} – {fmtTime(b.endTime)}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-neutral-500 whitespace-nowrap">
                  {b.bookingCode}
                </td>
                <td className="px-4 py-3 text-sm text-neutral-600">
                  {b.serviceName}
                </td>
                <td className="px-4 py-3 text-sm text-neutral-600">
                  {b.doctorName ?? "—"}
                </td>
                <td className="px-4 py-3">
                  <button
                    className="btn btn-secondary text-xs py-1 px-2"
                    onClick={() => navigate(`/patient/medical-history/${b.bookingId}`)}
                  >
                    Xem phiếu khám
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-neutral-500">
          <span>Trang {page + 1} / {totalPages}</span>
          <div className="flex gap-1">
            <button
              className="btn btn-secondary py-1 px-2"
              disabled={page === 0}
              onClick={() => setPage(p => p - 1)}
            >
              <ChevronLeft size={14} />
            </button>
            <button
              className="btn btn-secondary py-1 px-2"
              disabled={page >= totalPages - 1}
              onClick={() => setPage(p => p + 1)}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
