// Drawer chi tiết một ca làm việc — hiển thị thông tin slot + danh sách booking bên trong
import { useEffect, useState } from "react";
import { X, Clock, MapPin, CheckCircle, XCircle, Users } from "lucide-react";
import { getAdminScheduleWithBookings } from "../../../../api/scheduleApi";
import type { ScheduleWithBookings, BookingInSlot } from "../../../../api/scheduleApi";
import DialogA11y from "../../../../components/shared/DialogA11y";

// Badge màu theo trạng thái booking trong slot
const BOOKING_STATUS_BADGE: Record<number, string> = {
  0: "badge-warning",
  1: "badge-success",
  2: "bg-teal-50 text-teal-700",
  3: "bg-dental-primary/10 text-dental-primary",
  4: "badge-success",
  5: "badge-danger",
  6: "bg-neutral-100 text-neutral-500",
  7: "badge-warning",
};

// Badge màu theo trạng thái duyệt slot
const CONFIRM_BADGE: Record<number, string> = {
  0: "bg-neutral-100 text-neutral-500",
  1: "badge-warning",
  2: "badge-success",
  3: "badge-danger",
};

function formatTime(t: string | null | undefined) {
  if (!t) return "?";
  return t.slice(0, 5);
}

function calcDuration(start: string, end: string): string {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const mins = (eh * 60 + em) - (sh * 60 + sm);
  if (mins <= 0) return "?";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h} giờ` : `${h}g${m}p`;
}

// Hiển thị một dòng booking bên trong slot
function BookingRow({ b }: { b: BookingInSlot }) {
  return (
    <div className="flex items-center gap-3 p-3 bg-neutral-50 rounded-xl border border-neutral-100">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-neutral-800 truncate">{b.patientName}</p>
        <p className="text-xs text-neutral-400">{b.patientPhone} · {b.bookingTypeLabel}</p>
      </div>
      <span className={`badge shrink-0 ${BOOKING_STATUS_BADGE[b.bookingStatus] ?? "bg-neutral-100"}`}>
        {b.bookingStatusLabel}
      </span>
    </div>
  );
}

interface Props {
  scheduleId: string | null;
  onClose: () => void;
}

export default function ScheduleSlotDrawer({ scheduleId, onClose }: Props) {
  const [data, setData] = useState<ScheduleWithBookings | null>(null);
  const [loading, setLoading] = useState(scheduleId !== null);
  const [error, setError] = useState<string | null>(null);

  // Đổi ca đang xem thì xoá dữ liệu cũ và bật loading ngay lúc render, trước khi effect gọi API
  const [shownScheduleId, setShownScheduleId] = useState(scheduleId);
  if (shownScheduleId !== scheduleId) {
    setShownScheduleId(scheduleId);
    setData(null);
    setError(null);
    setLoading(scheduleId !== null);
  }

  // Tải chi tiết slot + booking khi scheduleId thay đổi; bỏ kết quả nếu người dùng đã chuyển sang ca khác
  useEffect(() => {
    if (!scheduleId) return;
    let cancelled = false;
    getAdminScheduleWithBookings(scheduleId)
      .then((res) => { if (!cancelled) setData(res); })
      .catch(() => { if (!cancelled) setError("Không thể tải chi tiết ca làm việc."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [scheduleId]);

  // Không render gì nếu không có scheduleId
  if (!scheduleId) return null;

  return (
    <>
      {/* Overlay mờ */}
      <div
        className="fixed inset-0 bg-black/40 z-40 backdrop-blur-xs"
        onClick={onClose}
      />

      {/* Panel drawer bên phải */}
      <div className="fixed top-0 right-0 h-full w-full max-w-md bg-white z-50 shadow-2xl flex flex-col">
        <DialogA11y onClose={onClose} panelIsParent />
        {/* Header */}
        <div className="p-5 border-b border-neutral-100 flex items-center justify-between shrink-0">
          <h2 className="text-base font-medium text-neutral-800">Chi tiết ca làm việc</h2>
          <button className="btn btn-secondary p-1.5" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* Nội dung */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading && (
            <div className="space-y-3 animate-pulse">
              <div className="h-24 bg-neutral-100 rounded-xl" />
              <div className="h-16 bg-neutral-100 rounded-xl" />
              <div className="h-16 bg-neutral-100 rounded-xl" />
            </div>
          )}

          {error && (
            <p className="text-sm text-neutral-400 text-center py-10">{error}</p>
          )}

          {!loading && data && (
            <>
              {/* Thông tin slot */}
              <div className="card p-4 space-y-3">
                <p className="text-xs text-neutral-400 font-medium uppercase tracking-wider">Thông tin ca</p>

                <div className="flex items-center gap-3">
                  <Clock size={15} className="text-teal-600 shrink-0" />
                  <div>
                    <p className="text-base font-medium text-neutral-800">
                      {formatTime(data.startTime)} – {formatTime(data.endTime)}
                    </p>
                    <p className="text-xs text-neutral-400">
                      {calcDuration(data.startTime, data.endTime)} · {data.workDate}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <MapPin size={15} className="text-teal-600 shrink-0" />
                  <div>
                    <p className="text-sm text-neutral-800">{data.roomName ?? "Chưa có phòng"}</p>
                    {data.departmentName && (
                      <p className="text-xs text-neutral-400">{data.departmentName}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`badge ${CONFIRM_BADGE[data.confirmStatus] ?? "bg-neutral-100"}`}>
                    {data.confirmStatusLabel}
                  </span>
                  <span className="text-xs text-neutral-400">
                    {data.currentSlots} / {data.maxSlots} bệnh nhân
                  </span>
                </div>
              </div>

              {/* Tóm tắt booking */}
              <div className="grid grid-cols-3 gap-2">
                <div className="card p-3 text-center">
                  <p className="text-lg font-medium text-neutral-800">{data.totalBookings}</p>
                  <p className="text-xs text-neutral-400 mt-0.5">Tổng booking</p>
                </div>
                <div className="card p-3 text-center">
                  <div className="flex items-center justify-center gap-1">
                    <CheckCircle size={13} className="text-teal-600" />
                    <p className="text-lg font-medium text-neutral-800">{data.confirmedCount}</p>
                  </div>
                  <p className="text-xs text-neutral-400 mt-0.5">Xác nhận</p>
                </div>
                <div className="card p-3 text-center">
                  <div className="flex items-center justify-center gap-1">
                    <XCircle size={13} className="text-red-500" />
                    <p className="text-lg font-medium text-neutral-800">{data.cancelledCount}</p>
                  </div>
                  <p className="text-xs text-neutral-400 mt-0.5">Đã huỷ</p>
                </div>
              </div>

              {/* Danh sách booking */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Users size={14} className="text-teal-600" />
                  <p className="text-xs font-medium text-neutral-500 uppercase tracking-wider">
                    Booking trong ca ({data.bookings.length})
                  </p>
                </div>

                {data.bookings.length === 0 ? (
                  <p className="text-sm text-neutral-400 text-center py-6">Chưa có booking nào trong ca này</p>
                ) : (
                  <div className="space-y-2">
                    {data.bookings.map((b) => (
                      <BookingRow key={b.bookingId} b={b} />
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
