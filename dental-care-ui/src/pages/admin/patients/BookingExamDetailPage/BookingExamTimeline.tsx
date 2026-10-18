// Timeline diễn biến ca khám: từ lúc đặt đến hoàn thành, huỷ hoặc no-show
import type { AdminBookingItem } from "../../../../api/patientApi";

function formatDateTime(val: string | null | undefined): string {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d.getTime())) return val;
  return d.toLocaleString("vi-VN");
}

interface Props {
  booking: AdminBookingItem;
}

export default function BookingExamTimeline({ booking }: Props) {
  const steps = [
    { label: "Đặt lịch", time: booking.bookedAt },
    { label: "Xác nhận", time: null },
    { label: "Check-in", time: booking.checkedInAt },
    { label: "Bắt đầu khám", time: booking.inProgressAt },
    { label: "Hoàn thành", time: booking.completedAt },
  ];

  return (
    <div className="card p-5 space-y-3">
      <h3 className="font-medium text-neutral-700 text-sm">Diễn biến ca khám</h3>
      <div className="space-y-2">
        {steps.map((step, idx) => {
          const hasTime = !!step.time;
          return (
            <div key={idx} className="flex items-start gap-3">
              <div className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${hasTime ? "bg-teal-500" : "bg-neutral-200"}`} />
              <div className="text-sm">
                <p className={`font-medium ${hasTime ? "text-neutral-800" : "text-neutral-400"}`}>{step.label}</p>
                {hasTime && <p className="text-xs text-neutral-400">{formatDateTime(step.time)}</p>}
              </div>
            </div>
          );
        })}
        {booking.bookingStatus === 5 && (
          <div className="flex items-start gap-3">
            <div className="w-2.5 h-2.5 rounded-full mt-1 shrink-0 bg-red-400" />
            <div className="text-sm">
              <p className="font-medium text-red-600">Đã huỷ</p>
              {booking.cancelledAt && <p className="text-xs text-neutral-400">{formatDateTime(booking.cancelledAt)}</p>}
              {booking.cancelReason && <p className="text-xs text-neutral-500 mt-0.5">Lý do: {booking.cancelReason}</p>}
              {booking.cancelledByName && <p className="text-xs text-neutral-400">Bởi: {booking.cancelledByName}</p>}
            </div>
          </div>
        )}
        {booking.bookingStatus === 6 && (
          <div className="flex items-start gap-3">
            <div className="w-2.5 h-2.5 rounded-full mt-1 shrink-0 bg-amber-400" />
            <div className="text-sm">
              <p className="font-medium text-amber-600">Không đến (No-show)</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
