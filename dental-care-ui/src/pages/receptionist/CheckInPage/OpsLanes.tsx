// Các cột của bảng luồng Vận hành trong ngày: cần xác nhận đến, chờ thanh toán, danh sách đang khám và hoàn tất
import { useState } from "react";
import type { ReactNode } from "react";
import type { BookingTaskResponse } from "../../../api/doctorBookingApi";
import { canCollectInvoice, type InvoiceResponse } from "../../../api/invoiceApi";
import { formatDoctorName, formatCurrency } from "../../../utils/formatUtils";
import useNow from "../../../hooks/useNow";
import { minutesLateToday } from "./checkInPageUtils";


// Chữ thời lượng chờ: phút, giờ, hoặc ngày khi quá 24 giờ
const formatWait = (minutes: number) => minutes >= 1440 ? `${Math.floor(minutes / 1440)} ngày` : minutes >= 60 ? `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút` : `${minutes} phút`;

// Khung chung của một cột: tiêu đề, số đếm, nội dung cuộn theo trang
export function Lane({ id, title, meta, children }: { id: string; title: string; meta: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-[1_1_340px] flex-col gap-2.5 rounded-2xl border border-line bg-surface-subtle p-3.5">
      <div className="flex items-baseline justify-between gap-2 px-1 pb-1">
        <h2 id={id} className="text-[15px] font-medium text-ink">{title}</h2>
        <span className="text-[13px] tabular-nums text-muted">{meta}</span>
      </div>
      {children}
    </section>
  );
}
const LaneSkeleton = () => <div className="space-y-2.5">{[0, 1, 2].map(item => <div key={item} className="h-28 animate-pulse rounded-xl bg-surface-raised" />)}</div>;
const LaneEmpty = ({ title, hint }: { title: string; hint: string }) => (
  <div className="rounded-xl border border-dashed border-line bg-surface-raised px-4 py-7 text-center">
    <p className="text-sm font-medium text-ink">{title}</p>
    <p className="mt-1 text-xs text-muted">{hint}</p>
  </div>
);

interface ArrivalsLaneProps {
  bookings: BookingTaskResponse[];
  loading: boolean;
  isToday: boolean;
  submittingBookingId: string | null;
  onCheckIn: (bookingId: string) => void;
  onLateReschedule: (booking: BookingTaskResponse) => void;
  onTransfer: (booking: BookingTaskResponse) => void;
}

// Cột 1: lịch chưa xác nhận đến, lịch trễ lên đầu và có viền đỏ, xác nhận đến bằng một lần bấm
export function ArrivalsLane({ bookings, loading, isToday, submittingBookingId, onCheckIn, onLateReschedule, onTransfer }: ArrivalsLaneProps) {
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const sorted = [...bookings].sort((a, b) => {
    const lateA = minutesLateToday(a.startTime, isToday);
    const lateB = minutesLateToday(b.startTime, isToday);
    if ((lateA > 0) !== (lateB > 0)) return lateA > 0 ? -1 : 1;
    return a.startTime.localeCompare(b.startTime);
  });
  const lateCount = sorted.filter(booking => minutesLateToday(booking.startTime, isToday) > 0).length;

  return (
    <Lane id="lane-arrivals" title="1. Cần xác nhận đến" meta={`${bookings.length} lịch${lateCount > 0 ? ` · ${lateCount} trễ` : ""}`}>
      {loading && bookings.length === 0 ? <LaneSkeleton /> : sorted.length === 0 ? (
        <LaneEmpty title="Không còn lịch chờ xác nhận" hint="Bệnh nhân có lịch hẹn sẽ hiện ở đây cho đến khi được xác nhận đến." />
      ) : sorted.map(booking => {
        const late = minutesLateToday(booking.startTime, isToday);
        const submitting = submittingBookingId === booking.bookingId;
        return (
          <article key={booking.bookingId} className={`relative flex flex-col gap-2 rounded-xl border bg-surface-raised p-3.5 ${late > 15 ? "border-danger/40" : "border-line"}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-[15px] font-medium text-ink">{booking.patientName}</span>
                <span className="text-xs tabular-nums text-muted">{booking.bookingCode} · {booking.patientCode}{booking.patientPhone ? ` · ${booking.patientPhone}` : ""}</span>
              </div>
              {late > 0
                ? <span className={late > 15 ? "badge badge-danger shrink-0" : "badge badge-warning shrink-0"}>Trễ {formatWait(late)}</span>
                : <span className="shrink-0 text-[15px] font-medium tabular-nums text-ink">{booking.startTime.slice(0, 5)}</span>}
            </div>
            <span className="text-[13px] text-muted">
              {late > 0 && `${booking.startTime.slice(0, 5)} · `}{booking.serviceName}{booking.doctorName ? ` · ${formatDoctorName(booking.doctorName)}` : ""}{booking.roomName ? ` · ${booking.roomName}` : ""}
            </span>
            {booking.allergyNote && <span className="badge badge-danger self-start">Dị ứng: {booking.allergyNote}</span>}
            <div className="flex gap-2">
              <button type="button" className="btn btn-primary min-h-10 flex-1" disabled={submitting} onClick={() => onCheckIn(booking.bookingId)}>
                {submitting ? "Đang xác nhận..." : "Xác nhận đến"}
              </button>
              {late > 10 && (
                <button type="button" className="btn btn-success-soft min-h-10" disabled={submitting} onClick={() => onLateReschedule(booking)}>
                  Dời lịch
                </button>
              )}
              <button type="button" className="btn btn-secondary min-h-10" aria-expanded={menuFor === booking.bookingId} onClick={() => setMenuFor(current => current === booking.bookingId ? null : booking.bookingId)}>
                Dời, chuyển…
              </button>
            </div>
            {menuFor === booking.bookingId && (
              <div className="absolute bottom-14 right-3 z-20 w-52 rounded-xl border border-line bg-surface-raised p-1.5 shadow-lg">
                <button type="button" className="w-full rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface-subtle" onClick={() => { setMenuFor(null); onTransfer(booking); }}>Chuyển bác sĩ</button>
              </div>
            )}
          </article>
        );
      })}
    </Lane>
  );
}

// Cột 3: hoá đơn chờ thu, số tiền hiện to, hoá đơn chờ quá 1 giờ được đánh dấu đỏ
export function PaymentsLane({ invoices, loading, inProgressCount, onCollect }: { invoices: InvoiceResponse[]; loading: boolean; inProgressCount: number; onCollect: (invoice: InvoiceResponse) => void }) {
  const total = invoices.reduce((sum, invoice) => sum + invoice.finalAmount, 0);
  const now = useNow();
  return (
    <Lane id="lane-payments" title="3. Chờ thanh toán" meta={`${invoices.length} hoá đơn · ${formatCurrency(total)}`}>
      {loading && invoices.length === 0 ? <LaneSkeleton /> : invoices.length === 0 ? (
        <LaneEmpty title="Không có hoá đơn chờ thu" hint="Hoá đơn hiện ở đây khi bác sĩ chốt dịch vụ." />
      ) : invoices.map(invoice => {
        const waited = Math.max(0, Math.floor((now - new Date(invoice.createdAt).getTime()) / 60_000));
        const collectible = canCollectInvoice(invoice);
        return (
          <article key={invoice.invoiceId} className="flex flex-col gap-2.5 rounded-xl border border-line bg-surface-raised p-3.5">
            <div className="flex items-start justify-between gap-2">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-[15px] font-medium text-ink">{invoice.patientName}</span>
                <span className="text-xs tabular-nums text-muted">{invoice.bookingCode} · {invoice.patientCode}</span>
              </span>
              <span className={`${waited >= 60 ? "badge badge-danger" : "badge badge-neutral"} shrink-0`}>Chờ {formatWait(waited)}</span>
            </div>
            <span className="line-clamp-2 text-[13px] text-muted">{invoice.items.map(item => item.serviceName || item.description).join(", ") || "Chưa có dòng dịch vụ"}</span>
            {!collectible && <span className="badge badge-warning self-start">Chờ bác sĩ hoàn tất ca khám</span>}
            <div className="flex items-center justify-between gap-2.5 border-t border-line pt-2.5">
              <span className="text-xl font-medium tabular-nums text-ink">{formatCurrency(invoice.finalAmount)}</span>
              <button type="button" className={collectible ? "btn btn-primary min-h-10" : "btn btn-secondary min-h-10"} onClick={() => onCollect(invoice)}>
                {collectible ? "Thu tiền" : "Xem hoá đơn"}
              </button>
            </div>
          </article>
        );
      })}
      <p className="rounded-xl border border-dashed border-line px-3.5 py-3 text-[13px] text-muted">
        Đang khám: {inProgressCount} bệnh nhân, sẽ chuyển vào cột này khi bác sĩ chốt hoá đơn.
      </p>
    </Lane>
  );
}

// Danh sách chỉ đọc cho bộ lọc Đang khám và Hoàn tất
// actionNote thay cho nút hành động khi dòng không thể thao tác, ví dụ ca không có đơn thuốc.
export function ReadOnlyList({ id, title, rows, emptyText, actionLabel, onAction }: { id: string; title: string; rows: { key: string; primary: string; secondary: string; badge: string; badgeClass: string; actionNote?: string }[]; emptyText: string; actionLabel?: string; onAction?: (key: string) => Promise<void> }) {
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Chặn bấm lặp trong lúc thao tác riêng của một dòng đang chạy.
  const handleAction = async (key: string) => {
    if (!onAction || busyKey) return;
    setBusyKey(key);
    try {
      await onAction(key);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <Lane id={id} title={title} meta={`${rows.length} bệnh nhân`}>
      {rows.length === 0 ? <LaneEmpty title={emptyText} hint="Danh sách cập nhật tự động." /> : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {rows.map(row => (
            <li key={row.key} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-raised px-3.5 py-3">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-sm font-medium text-ink">{row.primary}</span>
                <span className="truncate text-xs text-muted">{row.secondary}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className={row.badgeClass}>{row.badge}</span>
                {onAction && actionLabel && (row.actionNote ? (
                  <span className="text-sm text-muted">{row.actionNote}</span>
                ) : (
                  <button type="button" className="btn btn-secondary min-h-10" disabled={busyKey !== null} onClick={() => void handleAction(row.key)}>
                    {busyKey === row.key ? "Đang tải..." : actionLabel}
                  </button>
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Lane>
  );
}
