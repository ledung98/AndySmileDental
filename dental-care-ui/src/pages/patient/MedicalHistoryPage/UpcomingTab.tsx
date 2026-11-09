import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { Clock, CalendarDays } from "lucide-react";
import { getMyBookings } from "../../../api/bookingPublicApi";
import type { BookingResult } from "../../../api/bookingPublicApi";
import CancelModal from "./CancelModal";
import RescheduleModal from "./RescheduleModal";

const fmtDate = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("vi-VN");
};

const fmtTime = (t?: string): string => t?.slice(0, 5) ?? "—";

function getUpcomingStatusBadge(status: number): { label: string; cls: string } {
  switch (status) {
    case 0: return { label: "Chờ xác nhận", cls: "badge badge-warning" };
    case 1: return { label: "Đã xác nhận",  cls: "badge badge-success" };
    default: return { label: "Không rõ",    cls: "badge" };
  }
}

interface UpcomingTabProps {
  onChanged: () => void;
}

// Tab lịch hẹn sắp tới: booking PENDING (0) hoặc CONFIRMED (1), nút hủy/dời lịch
export default function UpcomingTab({ onChanged }: UpcomingTabProps) {
  const [bookings, setBookings]             = useState<BookingResult[]>([]);
  const [loading, setLoading]               = useState(true);
  const [cancelTarget, setCancelTarget]     = useState<BookingResult | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<BookingResult | null>(null);

  const fetchUpcoming = useCallback(async () => {
    setLoading(true);
    try {
      // Lấy toàn bộ booking rồi lọc client-side lấy PENDING và CONFIRMED
      const res = await getMyBookings({ page: 0, size: 50 });
      const all: BookingResult[] = res.data.data.content;
      const upcoming = all
        .filter(b => b.bookingStatus === 0 || b.bookingStatus === 1)
        .sort((a, b) => {
          // Sắp xếp theo ngày khám tăng dần
          const da = new Date(a.workDate + "T" + a.startTime);
          const db = new Date(b.workDate + "T" + b.startTime);
          return da.getTime() - db.getTime();
        });
      setBookings(upcoming);
    } catch {
      toast.error("Không thể tải lịch hẹn, vui lòng thử lại");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchUpcoming(); }, [fetchUpcoming]);

  const handleActionSuccess = () => {
    setCancelTarget(null);
    setRescheduleTarget(null);
    fetchUpcoming();
    onChanged();
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="card p-4 animate-pulse space-y-3">
            <div className="h-4 bg-neutral-100 rounded w-40" />
            <div className="h-3 bg-neutral-100 rounded w-56" />
            <div className="flex gap-2">
              <div className="h-8 bg-neutral-100 rounded-xl w-20" />
              <div className="h-8 bg-neutral-100 rounded-xl w-20" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (bookings.length === 0) {
    return (
      <div className="card p-10 flex flex-col items-center text-neutral-400 text-sm">
        <Clock size={36} className="mb-3 opacity-30" />
        <p>Không có lịch hẹn sắp tới</p>
        <p className="text-xs mt-1 text-neutral-300">
          Các lịch PENDING và CONFIRMED sẽ hiển thị tại đây
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3">
        <p className="text-sm text-neutral-500">{bookings.length} lịch hẹn sắp tới</p>
        {bookings.map(b => {
          const badge = getUpcomingStatusBadge(b.bookingStatus);
          return (
            <div key={b.bookingId} className="card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-neutral-800">{b.serviceName}</p>
                  <p className="text-xs text-neutral-500 mt-0.5">Mã: {b.bookingCode}</p>
                </div>
                <span className={badge.cls}>{badge.label}</span>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
                <span className="flex items-center gap-1">
                  <CalendarDays size={12} />
                  {fmtDate(b.workDate)}
                </span>
                <span className="flex items-center gap-1">
                  <Clock size={12} />
                  {fmtTime(b.startTime)} &ndash; {fmtTime(b.endTime)}
                </span>
                {b.doctorName && <span>Bác sĩ: {b.doctorName}</span>}
              </div>

              {b.note && (
                <p className="text-xs text-neutral-400 italic">Ghi chú: {b.note}</p>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  className="btn btn-secondary text-xs py-1.5 px-3"
                  onClick={() => setRescheduleTarget(b)}
                >
                  Dời lịch
                </button>
                <button
                  className="text-xs py-1.5 px-3 rounded-xl border border-red-200 text-red-500 hover:bg-red-50 transition-colors"
                  onClick={() => setCancelTarget(b)}
                >
                  Hủy lịch
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {cancelTarget && (
        <CancelModal
          booking={cancelTarget}
          onClose={() => setCancelTarget(null)}
          onSuccess={handleActionSuccess}
        />
      )}
      {rescheduleTarget && (
        <RescheduleModal
          booking={rescheduleTarget}
          onClose={() => setRescheduleTarget(null)}
          onSuccess={handleActionSuccess}
        />
      )}
    </>
  );
}
