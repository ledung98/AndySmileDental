// Hiển thị thẻ thông tin chi tiết một lịch hẹn cho bệnh nhân bao gồm trạng thái, tiến trình và các nút thao tác
import { Calendar, Clock, User, MapPin, CalendarDays } from "lucide-react";
import { Link } from "react-router-dom";
import type { BookingResult } from "../../../api/bookingPublicApi";
import BookingStepper from "./BookingStepper";

const fmtDate = (iso: string): string => {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("vi-VN", { weekday: "long", year: "numeric", month: "2-digit", day: "2-digit" });
};

const fmtDateShort = (iso: string): string => {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("vi-VN");
};

const fmtTime = (t: string): string => t?.slice(0, 5) ?? "";

function isPastWorkDate(workDate: string | null | undefined): boolean {
  // Booking chưa gắn slot (chờ chọn giờ) không có workDate, không tính là quá hạn
  if (!workDate) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(`${workDate}T00:00:00`).getTime() < today.getTime();
}

function getStatusBadge(status: number, isPast: boolean): { label: string; cls: string } {
  if (isPast && (status === 0 || status === 1)) {
    return { label: "Trễ lịch hẹn", cls: "badge badge-danger" };
  }
  switch (status) {
    case 0: return { label: "Chờ xác nhận",    cls: "badge badge-warning" };
    case 1: return { label: "Đã xác nhận",      cls: "badge badge-success" };
    case 2: return { label: "Đã đến phòng khám", cls: "badge badge-info" };
    case 3: return { label: "Đang được xử lý",  cls: "badge badge-info" };
    case 7: return { label: "Chờ thanh toán",   cls: "badge badge-warning" };
    case 4: return { label: "Hoàn thành",        cls: "badge badge-success" };
    case 5: return { label: "Đã hủy",            cls: "badge badge-danger" };
    case 6: return { label: "Không đến",         cls: "badge badge-danger" };
    case 8: return { label: "Chờ chọn giờ",      cls: "badge badge-warning" };
    default: return { label: "Không rõ",        cls: "badge" };
  }
}

interface BookingCardProps {
  booking: BookingResult;
  onCancel: (b: BookingResult) => void;
  onReschedule: (b: BookingResult) => void;
}

// Card hiển thị một lịch hẹn sắp tới: thông tin ngày giờ, badge trạng thái, stepper, nút hủy/dời
export default function BookingCard({ booking: b, onCancel, onReschedule }: BookingCardProps) {
  const past  = isPastWorkDate(b.workDate);
  const overdue = past && (b.bookingStatus === 0 || b.bookingStatus === 1);
  const badge = getStatusBadge(b.bookingStatus, past);

  // Lịch chờ chọn giờ (8) chưa có ngày khám nên luôn huỷ được: bệnh nhân bỏ buổi tái khám mà không huỷ cả kế hoạch
  const canCancel = b.bookingStatus === 8 || (!past && (b.bookingStatus === 0 || b.bookingStatus === 1));
  // Lịch tái khám hệ thống tạo nhưng chưa có giờ: bệnh nhân cần tự chọn giờ
  const needsSlot = b.bookingStatus === 8 || (!!b.suggestedDate && !b.doctorScheduleId && b.bookingStatus === 0);

  // Dời lịch: chỉ áp dụng cho booking tái khám được hệ thống tạo tự động (có suggestedDate),
  // và ngày hiện tại nằm trong khung suggestedDate ±7 ngày.
  const canReschedule = (() => {
    if (!b.suggestedDate) return false;
    if (b.bookingStatus !== 0 && b.bookingStatus !== 1 && b.bookingStatus !== 8) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const suggested = new Date(b.suggestedDate + "T00:00:00");
    const diffMs  = suggested.getTime() - today.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    // Chưa có giờ thì cho chọn đến hết khung +7 ngày; đã có giờ thì giữ quy tắc +/- 7 ngày quanh hôm nay
    return needsSlot ? diffDays >= -7 : diffDays >= -7 && diffDays <= 7;
  })();

  return (
    <div
      className={[
        "card p-4 space-y-3 transition-all",
        overdue ? "border-neutral-200 bg-neutral-50/60 opacity-80" : "",
      ].join(" ")}
    >
      {/* Mã lịch hẹn + badge trạng thái */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs text-neutral-400">Mã lịch hẹn</p>
          <p className="text-sm font-medium text-neutral-700 mt-0.5">{b.bookingCode}</p>
        </div>
        <span className={badge.cls}>{badge.label}</span>
      </div>

      {/* Block ngày giờ nổi bật */}
      <div className="flex items-center gap-3 p-3 rounded-xl bg-dental-50/60 border border-dental-100/50 dark:bg-dental-500/10 dark:border-dental-500/20">
        <div className="p-2 rounded-lg bg-dental-600 text-white shrink-0">
          <Calendar className="h-4 w-4" />
        </div>
        <div>
          <p className="text-[10px] text-dental-700 dark:text-dental-300 font-medium uppercase tracking-wider">
            {needsSlot ? "Bác sĩ hẹn tái khám khoảng" : "Thời gian khám"}
          </p>
          <p className="text-sm text-dental-900 dark:text-dental-100 font-medium mt-0.5">
            {needsSlot
              ? fmtDate(b.suggestedDate ?? "")
              : `${fmtTime(b.startTime)} • ${fmtDate(b.workDate)}`}
          </p>
        </div>
      </div>

      {/* Thông tin bác sĩ và phòng */}
      <div className="space-y-1.5 text-sm text-neutral-600">
        <div className="flex items-center gap-2">
          <User size={14} className="text-neutral-400 shrink-0" />
          <span>{b.doctorName ?? "Chưa phân công bác sĩ"}</span>
        </div>
        {b.roomName && (
          <div className="flex items-center gap-2">
            <MapPin size={14} className="text-neutral-400 shrink-0" />
            <span>{b.roomName}</span>
          </div>
        )}
        {!needsSlot && (
          <div className="flex items-center gap-2">
            <Clock size={14} className="text-neutral-400 shrink-0" />
            <span className="text-neutral-500 text-xs">Lịch bắt đầu từ {fmtTime(b.startTime)}</span>
          </div>
        )}
      </div>

      {/* Tên dịch vụ — dùng dental token */}
      <div>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-dental-50 text-dental-800 border border-dental-100 dark:bg-dental-500/10 dark:text-dental-200 dark:border-dental-500/20">
          {b.serviceName}
        </span>
      </div>

      {/* Banner ngày gợi ý tái khám */}
      {b.suggestedDate && !past && !needsSlot && (
        <div className="flex items-center gap-2 text-xs bg-dental-50 border border-dental-100 rounded-xl px-3 py-2">
          <CalendarDays size={12} className="text-dental-500 shrink-0" />
          <span className="text-dental-700">
            Ngày tái khám gợi ý:{" "}
            <span className="font-medium">{fmtDateShort(b.suggestedDate)}</span>
          </span>
        </div>
      )}

      {/* Stepper trạng thái: chỉ hiện khi booking chưa hủy và chưa no-show */}
      {b.bookingStatus !== 5 && b.bookingStatus !== 6 && (
        <BookingStepper status={b.bookingStatus} />
      )}

      {overdue && (
        <p className="text-xs text-neutral-400">
          Lịch hẹn này đã qua ngày hẹn nhưng chưa được check-in. Vui lòng liên hệ phòng khám nếu cần hỗ trợ.
        </p>
      )}

      {/* Nút hành động */}
      {needsSlot && (
        <p className="text-xs text-neutral-500">
          Hệ thống chưa tìm được giờ phù hợp. Chọn giờ trong khoảng 7 ngày trước hoặc sau ngày bác sĩ hẹn.
        </p>
      )}

      {(canCancel || canReschedule) && (
        <div className="flex justify-end gap-2 pt-1">
          {canReschedule && (
            <button
              className={`btn ${needsSlot ? "btn-primary" : "btn-secondary"} text-xs py-1.5 px-3`}
              onClick={() => onReschedule(b)}
            >
              {needsSlot ? "Chọn giờ tái khám" : b.suggestedDate ? "Dời lịch tái khám" : "Dời lịch hẹn"}
            </button>
          )}
          {canCancel && (
            <button
              className="btn btn-danger text-xs py-1.5 px-3"
              onClick={() => onCancel(b)}
            >
              {b.bookingStatus === 8 ? "Bỏ buổi tái khám" : "Hủy lịch hẹn"}
            </button>
          )}
        </div>
      )}
      {b.bookingStatus === 4 && (
        <div className="flex justify-end pt-1">
          <Link className="btn btn-secondary text-xs py-1.5 px-3" to={`/patient/medical-history/${b.bookingId}`}>
            Xem phiếu khám
          </Link>
        </div>
      )}
      {b.bookingStatus === 7 && import.meta.env.VITE_VNPAY_ENABLED === "true" && (
        <div className="flex justify-end pt-1">
          <Link className="btn btn-primary text-xs py-1.5 px-3" to={`/patient/payments/booking/${b.bookingId}`}>
            Xem hóa đơn và thanh toán VNPay
          </Link>
        </div>
      )}
    </div>
  );
}
