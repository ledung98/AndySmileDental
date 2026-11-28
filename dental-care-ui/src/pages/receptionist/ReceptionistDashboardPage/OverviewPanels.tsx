// Các khối thông tin của trang Tổng quan lễ tân: cần chú ý, bác sĩ hôm nay, lịch ngày mai.
// Chỉ hiển thị trạng thái, không có nút thao tác.
import type { BookingTaskResponse } from "../../../api/doctorBookingApi";
import type { ReceptionistPendingInvoice, ReceptionistUrgentAction } from "../../../types/dashboard";
import type { DoctorAvailabilitySignal, QueueEntrySummary } from "../../../types/queue";
import { formatDoctorName } from "../../../utils/formatUtils";
import { formatCurrency, formatTime } from "./dashboardUtils";
import { formatMinutes, minutesSince, type DoctorState, type DoctorToday } from "./overviewUtils";

const LONG_WAIT_MINUTES = 20;
const LONG_PENDING_MINUTES = 60;

interface WatchProps {
  urgent: ReceptionistUrgentAction[];
  signals: DoctorAvailabilitySignal[];
  waiting: QueueEntrySummary[];
  invoices: ReceptionistPendingInvoice[];
}

interface WatchItem { key: string; chip: string; chipClass: string; title: string; sub: string }

// Gom các điểm cần chú ý: trễ check-in, hoá đơn chờ lâu, bác sĩ báo rảnh, người chờ khám lâu
export function OverviewWatchList({ urgent, signals, waiting, invoices }: WatchProps) {
  const items: WatchItem[] = [
    ...urgent.filter(item => item.type === "OVERDUE_CHECKIN").map(item => ({
      key: `late-${item.targetId}`, chip: "Trễ", chipClass: "badge badge-danger", title: item.description, sub: `Hẹn lúc ${formatTime(item.appointmentTime)}`,
    })),
    ...invoices.filter(invoice => minutesSince(invoice.pendingSince) >= LONG_PENDING_MINUTES).slice(0, 3).map(invoice => ({
      key: `invoice-${invoice.invoiceId}`, chip: "Chờ thu", chipClass: "badge badge-warning",
      title: `Hoá đơn ${invoice.bookingCode} chờ ${formatMinutes(minutesSince(invoice.pendingSince))}`,
      sub: `${formatCurrency(invoice.finalAmount)} · ${invoice.patientName}`,
    })),
    ...signals.filter(signal => signal.availableSlots > 0).map(signal => ({
      key: `signal-${signal.signalId}`, chip: "Bác sĩ rảnh", chipClass: "badge badge-success",
      title: `${formatDoctorName(signal.doctorName)} nhận thêm được ${signal.availableSlots} khách`,
      sub: `${signal.roomName?.trim() || "Chưa có phòng"} · báo lúc ${new Date(signal.updatedAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`,
    })),
    ...waiting.filter(entry => minutesSince(entry.enteredAt) >= LONG_WAIT_MINUTES).slice(0, 3).map(entry => ({
      key: `wait-${entry.queueEntryId}`, chip: "Chờ lâu", chipClass: "badge badge-info",
      title: `${entry.patientName} đã chờ khám ${formatMinutes(minutesSince(entry.enteredAt))}`,
      sub: `Hàng của ${formatDoctorName(entry.doctorName)}, số ${entry.queueNumber}`,
    })),
  ];

  return (
    <article aria-labelledby="watch-title" className="card flex min-w-0 flex-[1_1_320px] flex-col gap-3 p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="watch-title" className="text-base font-medium text-neutral-900">Cần chú ý</h2>
        <span className="text-[13px] tabular-nums text-neutral-500">{items.length} mục</span>
      </div>
      {items.length === 0 ? (
        <div className="rounded-xl bg-neutral-50 px-4 py-8 text-center">
          <p className="text-sm font-medium text-neutral-800">Mọi việc đang đúng giờ</p>
          <p className="mt-1 text-xs text-neutral-500">Không có lịch trễ, hoá đơn chờ lâu hay người chờ khám quá {LONG_WAIT_MINUTES} phút.</p>
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {items.map(item => (
            <li key={item.key} className="flex items-start gap-2.5 rounded-xl bg-neutral-50 p-3.5">
              <span className={`${item.chipClass} shrink-0`}>{item.chip}</span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-medium text-neutral-900">{item.title}</span>
                <span className="text-xs text-neutral-500">{item.sub}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-neutral-500">Xử lý các mục này ở màn hình Vận hành trong ngày.</p>
    </article>
  );
}

const STATE_LABEL: Record<DoctorState, { text: string; className: string }> = {
  ready: { text: "Sẵn sàng", className: "badge badge-success" },
  busy: { text: "Đang khám", className: "badge badge-info" },
  waiting: { text: "Có người chờ", className: "badge badge-warning" },
  idle: { text: "Chưa có khách", className: "badge badge-neutral" },
};

// Thẻ từng bác sĩ: phòng, đang khám ai, số người chờ
export function OverviewDoctorsToday({ doctors }: { doctors: DoctorToday[] }) {
  return (
    <article aria-labelledby="doctors-today-title" className="card flex flex-col gap-3.5 p-5 md:p-6">
      <div>
        <h2 id="doctors-today-title" className="text-base font-medium text-neutral-900">Bác sĩ hôm nay</h2>
        <p className="mt-1 text-[13px] text-neutral-500">Ai đang khám, ai đang rảnh, hàng chờ bao nhiêu người</p>
      </div>
      {doctors.length === 0 ? (
        <p className="rounded-xl bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-500">Hôm nay chưa có bác sĩ nào có lịch hẹn.</p>
      ) : (
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-2.5 p-0">
          {doctors.map(doctor => (
            <li key={doctor.name} className="flex flex-col gap-1.5 rounded-xl border border-neutral-200 p-3.5">
              <span className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-medium text-neutral-900">{formatDoctorName(doctor.name)}</span>
                <span className={`${STATE_LABEL[doctor.state].className} shrink-0`}>{STATE_LABEL[doctor.state].text}</span>
              </span>
              <span className="text-[13px] text-neutral-600">
                {doctor.rooms.join(", ") || "Chưa có phòng"}
                {doctor.currentPatient ? ` · khám ${doctor.currentPatient}` : doctor.availableSlots > 0 ? ` · nhận thêm ${doctor.availableSlots} khách` : ""}
              </span>
              <span className="text-[13px] tabular-nums text-neutral-500">Hàng chờ {doctor.queueCount} người</span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

// Danh sách lịch hẹn ngày mai để lễ tân nắm trước; trạng thái gọi xác nhận cần thêm trường lưu trữ nên chưa hiển thị
export function OverviewTomorrow({ bookings, total }: { bookings: BookingTaskResponse[]; total: number }) {
  return (
    <article aria-labelledby="tomorrow-title" className="card flex flex-col gap-3.5 p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h2 id="tomorrow-title" className="text-base font-medium text-neutral-900">Lịch hẹn ngày mai</h2>
          <p className="mt-1 text-[13px] text-neutral-500">{total} lịch, sắp theo giờ hẹn</p>
        </div>
      </div>
      {bookings.length === 0 ? (
        <p className="rounded-xl bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-500">Ngày mai chưa có lịch hẹn nào.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {bookings.map(booking => (
            <li key={booking.bookingId} className="grid grid-cols-[52px_minmax(0,1fr)] items-center gap-3 border-t border-neutral-100 py-2.5">
              <span className="text-sm font-medium tabular-nums text-neutral-900">{formatTime(booking.startTime)}</span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-sm font-medium text-neutral-900">{booking.patientName}</span>
                <span className="truncate text-xs text-neutral-500">{booking.serviceName}{booking.doctorName ? ` · ${formatDoctorName(booking.doctorName)}` : ""}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {total > bookings.length && <p className="text-xs text-neutral-500">Còn {total - bookings.length} lịch khác.</p>}
    </article>
  );
}
