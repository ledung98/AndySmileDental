// Phần đầu trang Tổng quan lễ tân: năm số liệu trực tiếp, cột lịch hẹn theo giờ và danh sách sắp đến trong 60 phút.
// Chỉ hiển thị thông tin, mọi thao tác nằm ở màn hình Vận hành trong ngày.
import type { ReceptionistCashierSummary, ReceptionistCheckinQueue, ReceptionistHourlyCapacity, ReceptionistTimelineSlot } from "../../../types/dashboard";
import type { QueueEntrySummary } from "../../../types/queue";
import { formatDoctorName } from "../../../utils/formatUtils";
import { formatCurrency, formatTime } from "./dashboardUtils";
import { formatMinutes, minutesLate, minutesSince } from "./overviewUtils";

interface LiveProps {
  queue: ReceptionistCheckinQueue;
  cashier: ReceptionistCashierSummary;
  slots: ReceptionistTimelineSlot[];
  waiting: QueueEntrySummary[];
  called: QueueEntrySummary[];
  rooms: number;
}

// Năm ô số liệu cập nhật theo polling, dòng phụ đổi màu khi có việc cần chú ý
export function OverviewLiveTiles({ queue, cashier, slots, waiting, called, rooms }: LiveProps) {
  const now = new Date();
  const notArrived = slots.flatMap(slot => slot.bookings.map(booking => ({ ...booking, startTime: slot.startTime })))
    .filter(booking => booking.bookingStatus === 1);
  const soon = notArrived.filter(booking => { const late = minutesLate(booking.startTime, now); return late <= 0 && late >= -60; }).length;
  const late = notArrived.filter(booking => minutesLate(booking.startTime, now) > 0).length;
  const averageWait = waiting.length === 0 ? 0 : Math.round(waiting.reduce((sum, entry) => sum + minutesSince(entry.enteredAt), 0) / waiting.length);

  const tiles = [
    { label: "Sắp đến trong 60 phút", value: soon, sub: late > 0 ? `${late} lịch đã trễ` : "Không có lịch trễ", tone: late > 0 ? "text-danger font-medium" : "text-muted" },
    { label: "Đang chờ khám", value: waiting.length, sub: waiting.length > 0 ? `chờ trung bình ${formatMinutes(averageWait)}` : "Hàng chờ trống", tone: averageWait >= 20 ? "text-warning font-medium" : "text-muted" },
    { label: "Đang khám", value: called.length || queue.inProgress, sub: rooms > 0 ? `${called.length}/${rooms} phòng đang dùng` : "Theo hàng chờ hiện tại", tone: "text-muted" },
    { label: "Chờ thu tiền", value: cashier.pendingInvoices, sub: formatCurrency(cashier.pendingAmount), tone: cashier.pendingInvoices > 0 ? "text-warning font-medium" : "text-muted" },
    { label: "Khách vãng lai", value: queue.walkInsToday, sub: `trung bình tuần ${queue.averageWalkInsPerDayThisWeek.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} mỗi ngày`, tone: "text-muted" },
  ];

  return (
    <section aria-label="Tình hình hiện tại" className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(190px,1fr))]">
      {tiles.map(tile => (
        <div key={tile.label} className="card flex flex-col gap-1.5 p-4">
          <span className="text-[13px] font-medium text-muted">{tile.label}</span>
          <span className="text-2xl font-medium leading-tight text-ink tabular-nums">{tile.value.toLocaleString("vi-VN")}</span>
          <span className={`text-[13px] ${tile.tone}`}>{tile.sub}</span>
        </div>
      ))}
    </section>
  );
}

interface TimelineProps { capacity: ReceptionistHourlyCapacity | null; capacityFailed?: boolean; slots: ReceptionistTimelineSlot[] }

// Cột số lịch đã đặt trên số chỗ của từng giờ, kèm danh sách người sắp đến hoặc đã trễ
export function OverviewHourlyTimeline({ capacity, capacityFailed = false, slots }: TimelineProps) {
  const now = new Date();
  const currentHour = now.getHours();
  // Điền đủ các giờ ở giữa để cột liên tục, giờ không có lịch làm việc hiện 0/0
  const rawHours = capacity?.hours ?? [];
  const hours = rawHours.length === 0 ? [] : (() => {
    const byHour = new Map(rawHours.map(item => [item.hour, item]));
    const first = Math.min(...rawHours.map(item => item.hour));
    const last = Math.max(...rawHours.map(item => item.hour));
    return Array.from({ length: last - first + 1 }, (_, index) => byHour.get(first + index) ?? { hour: first + index, booked: 0, capacity: 0 });
  })();

  const upcoming = slots
    .flatMap(slot => slot.bookings.map(booking => ({ ...booking, startTime: slot.startTime })))
    .filter(booking => {
      const late = minutesLate(booking.startTime, now);
      return (booking.bookingStatus === 1 && late > 0) || (late <= 0 && late >= -60);
    })
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
    .slice(0, 6);

  // Nhãn trạng thái thay cho nút thao tác: trễ, chưa đến, đã đến
  const stateOf = (status: number, startTime: string) => {
    if (status === 1) {
      const late = minutesLate(startTime, now);
      if (late > 15) return { text: `Trễ ${formatMinutes(late)}`, className: "badge badge-danger" };
      if (late > 0) return { text: `Trễ ${late} phút`, className: "badge badge-warning" };
      return { text: "Chưa đến", className: "badge badge-neutral" };
    }
    if (status === 3) return { text: "Đang khám", className: "badge badge-info" };
    if (status === 7) return { text: "Chờ thanh toán", className: "badge badge-warning" };
    if (status === 4) return { text: "Hoàn tất", className: "badge badge-success" };
    return { text: "Đã đến", className: "badge badge-success" };
  };

  return (
    <article aria-labelledby="hourly-title" className="card flex min-w-0 flex-[999_1_560px] flex-col gap-5 p-5 md:p-6">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h2 id="hourly-title" className="text-base font-medium text-ink">Lịch hẹn hôm nay theo giờ</h2>
          <p className="mt-1 text-[13px] text-muted">Số lịch đã đặt trên số chỗ của từng giờ</p>
        </div>
        <ul className="m-0 flex list-none flex-wrap items-center gap-3.5 p-0 text-[13px] text-muted">
          <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px] bg-brand" />Đã đặt</li>
          <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px] bg-brand-hover" />Kín chỗ</li>
          <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px] bg-surface-subtle" />Còn trống</li>
        </ul>
      </div>
      {capacityFailed && hours.length === 0 ? (
        <p className="rounded-xl bg-surface-subtle px-4 py-6 text-center text-sm text-muted">Chưa tải được số chỗ theo giờ. Trang sẽ tự thử lại sau 30 giây.</p>
      ) : hours.length === 0 ? (
        <p className="rounded-xl bg-surface-subtle px-4 py-6 text-center text-sm text-muted">Hôm nay chưa có lịch làm việc nào được duyệt.</p>
      ) : (
        <div className="overflow-x-auto">
          <ul className="m-0 grid min-w-[480px] list-none items-end gap-1.5 p-0" style={{ gridTemplateColumns: `repeat(${hours.length}, minmax(0, 1fr))` }}>
            {hours.map(hour => {
              const percent = hour.capacity > 0 ? Math.min(100, Math.round((hour.booked / hour.capacity) * 100)) : hour.booked > 0 ? 100 : 0;
              const isNow = hour.hour === currentHour;
              return (
                <li key={hour.hour} className="flex flex-col items-center gap-1.5" aria-label={`${hour.hour} giờ: ${hour.booked} trên ${hour.capacity} chỗ`}>
                  <span className="text-xs font-medium tabular-nums text-ink">{hour.booked}/{hour.capacity}</span>
                  <span className={`flex h-24 w-full items-end overflow-hidden rounded-lg bg-surface-subtle ${isNow ? "outline-2 outline-offset-2 outline-brand" : ""}`}>
                    <span className={percent >= 100 ? "w-full bg-brand-hover" : "w-full bg-brand"} style={{ height: `${percent}%` }} />
                  </span>
                  <span className={`text-xs tabular-nums ${isNow ? "font-medium text-brand" : "text-muted"}`}>{isNow ? "Bây giờ" : `${hour.hour}h`}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <div>
        <h3 className="mb-2 text-sm font-medium text-ink">Sắp đến trong 60 phút và lịch đang trễ</h3>
        {upcoming.length === 0 ? (
          <p className="rounded-xl bg-surface-subtle px-4 py-5 text-sm text-muted">Không có lịch nào trong 60 phút tới.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {upcoming.map(booking => {
              const state = stateOf(booking.bookingStatus, booking.startTime);
              return (
                <li key={booking.bookingId} className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3 border-t border-line py-3">
                  <span className="text-[15px] font-medium tabular-nums text-ink">{formatTime(booking.startTime)}</span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-sm font-medium text-ink">{booking.patientName}</span>
                    <span className="truncate text-[13px] text-muted">{booking.serviceName} · {formatDoctorName(booking.doctorName)}</span>
                  </span>
                  <span className={state.className}>{state.text}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </article>
  );
}
