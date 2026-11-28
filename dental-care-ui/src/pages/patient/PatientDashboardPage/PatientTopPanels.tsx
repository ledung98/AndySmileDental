// Phần đầu dashboard bệnh nhân v2: việc cần làm và lịch hẹn tiếp theo (hoặc lịch đang ở phòng khám).
import { Link } from "react-router-dom";
import BookingStepper from "../MyBookingsPage/BookingStepper";
import type { PatientCurrentVisit, PatientNextBookingSummary, PatientPendingPayment, PatientUnratedVisit } from "../../../types/dashboard";
import { formatDoctorName } from "../../../utils/formatUtils";
import { formatCurrency, formatTime } from "./dashboardUtils";

// Ngày dạng dd/MM từ chuỗi yyyy-MM-dd
export const dayMonth = (value: string) => `${value.slice(8, 10)}/${value.slice(5, 7)}`;

interface TodoProps {
  payments: PatientPendingPayment[];
  unrated: PatientUnratedVisit[];
  onRate: (visit: PatientUnratedVisit) => void;
}

// Dải việc cần bạn làm: chỉ hiện khi có hoá đơn chờ thanh toán hoặc lần khám chưa đánh giá
export function PatientTodoStrip({ payments, unrated, onRate }: TodoProps) {
  if (payments.length === 0 && unrated.length === 0) return null;
  const payTotal = payments.reduce((sum, item) => sum + (item.amount ?? 0), 0);
  const firstPay = payments[0];
  const firstRate = unrated[0];
  const payTitle = payments.length === 1
    ? `Thanh toán lần khám ${firstPay.serviceName}`
    : `Thanh toán ${payments.length} lần khám${payTotal > 0 ? `, tổng ${formatCurrency(payTotal)}` : ""}`;
  const paySub = payments.length === 1
    ? `${firstPay.patientName} · ${dayMonth(firstPay.workDate)}${firstPay.amount ? ` · ${formatCurrency(firstPay.amount)}` : ""}`
    : payments.slice(0, 2).map(item => `${item.serviceName} ${dayMonth(item.workDate)}`).join(" · ") + (payments.length > 2 ? ` và ${payments.length - 2} lần khác` : "");

  return (
    <section aria-label="Việc cần bạn làm" className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {firstPay && (
        <div className="card flex items-center gap-4 border-l-4! border-l-red-600! p-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-neutral-900">{payTitle}</p>
            <p className="mt-0.5 truncate text-[13px] tabular-nums text-neutral-500">{paySub}</p>
          </div>
          <Link className="btn btn-primary shrink-0" to={payments.length === 1 ? `/patient/payments/booking/${firstPay.bookingId}` : "/patient/bookings"}>
            {payments.length === 1 ? "Thanh toán" : "Xem và thanh toán"}
          </Link>
        </div>
      )}
      {firstRate && (
        <div className="card flex items-center gap-4 border-l-4! border-l-dental-600! p-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-neutral-900">Đánh giá lần khám với {formatDoctorName(firstRate.doctorName)}</p>
            <p className="mt-0.5 truncate text-[13px] text-neutral-500">
              {firstRate.serviceName} · {dayMonth(firstRate.workDate)}{unrated.length > 1 ? ` · còn ${unrated.length - 1} lần khác chưa đánh giá` : ""}
            </p>
          </div>
          <button type="button" className="btn btn-secondary shrink-0" onClick={() => onRate(firstRate)}>Đánh giá</button>
        </div>
      )}
    </section>
  );
}

const WEEKDAY = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

// Khối ngày lớn bên trái thẻ lịch hẹn
function DateBlock({ workDate }: { workDate: string }) {
  const date = new Date(`${workDate}T00:00:00`);
  return (
    <div className="flex w-[72px] shrink-0 flex-col items-center justify-center rounded-2xl bg-dental-50 py-2.5 text-dental-700 dark:bg-dental-900/40 dark:text-dental-200">
      <span className="text-xs font-medium">THÁNG {date.getMonth() + 1}</span>
      <span className="text-3xl font-semibold leading-tight tabular-nums">{String(date.getDate()).padStart(2, "0")}</span>
      <span className="text-xs font-medium">{WEEKDAY[date.getDay()]}</span>
    </div>
  );
}

interface VisitProps { summary: PatientNextBookingSummary; current: PatientCurrentVisit | null }

// Thẻ lịch hẹn: ưu tiên lịch đang ở phòng khám hôm nay, sau đó tới lịch sắp tới, cuối cùng là lời mời đặt lịch
export function PatientVisitHero({ summary, current }: VisitProps) {
  if (current) {
    const isExam = current.bookingStatus === 3;
    return (
      <section aria-labelledby="visit-title" className="card flex flex-col gap-4 border-2! border-dental-600! p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p id="visit-title" className="text-[13px] font-medium text-dental-700 dark:text-dental-300">{isExam ? "Bạn đang được khám" : "Bạn đã đến phòng khám"}</p>
            <p className="mt-1 text-xl font-medium text-neutral-900">{current.serviceName}</p>
            <p className="mt-1.5 text-sm tabular-nums text-neutral-600">
              Hẹn {formatTime(current.startTime)} · {formatDoctorName(current.doctorName)}{current.roomName ? ` · ${current.roomName}` : ""}
            </p>
            <p className="mt-1 text-[13px] text-neutral-500">Hồ sơ: {current.patientName} · Mã {current.bookingCode}</p>
          </div>
          <span className={isExam ? "badge badge-info" : "badge badge-success"}>
            {isExam ? "Đang khám" : `Đã đến${current.checkedInAt ? ` lúc ${current.checkedInAt.slice(11, 16)}` : ""}`}
          </span>
        </div>
        <BookingStepper status={current.bookingStatus} />
        {!isExam && <p className="rounded-xl bg-neutral-50 px-3 py-2.5 text-[13px] text-neutral-600">Vui lòng ngồi chờ, nhân viên sẽ gọi tên bạn khi tới lượt.</p>}
      </section>
    );
  }

  const booking = summary.nextBooking;
  if (!booking) {
    return (
      <section className="card flex flex-col items-start gap-3 p-5 sm:p-6">
        <h2 className="text-lg font-medium text-neutral-900">Bạn chưa có lịch hẹn sắp tới</h2>
        <p className="text-sm text-neutral-500">Đặt lịch với bác sĩ để được tư vấn và chăm sóc răng miệng đúng lúc.</p>
        <Link className="btn btn-primary" to="/booking">Đặt lịch khám</Link>
      </section>
    );
  }

  const days = summary.daysUntilNextBooking;
  const countdown = days === null ? "" : days === 0 ? "hôm nay" : days === 1 ? "ngày mai" : `còn ${days} ngày`;
  return (
    <section aria-labelledby="next-title" className="card flex flex-col gap-4 border-dental-200 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 gap-4">
          <DateBlock workDate={booking.workDate} />
          <div className="min-w-0">
            <p id="next-title" className="text-[13px] font-medium text-dental-700 dark:text-dental-300">Lịch hẹn tiếp theo{countdown ? ` · ${countdown}` : ""}</p>
            <p className="mt-1 text-xl font-medium text-neutral-900">{booking.serviceName}</p>
            <p className="mt-1.5 text-sm tabular-nums text-neutral-600">
              {formatTime(booking.startTime)} · {formatDoctorName(booking.doctorName)} · {booking.roomName ?? "Phòng khám sẽ được cập nhật"}
            </p>
            <p className="mt-1 text-[13px] text-neutral-500">Hồ sơ: {booking.patientName} · Mã {booking.bookingCode}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="btn btn-secondary" to="/patient/bookings">Xem chi tiết</Link>
          {booking.cancellable && <Link className="btn btn-secondary" to="/patient/bookings">Huỷ lịch</Link>}
        </div>
      </div>
      <BookingStepper status={booking.bookingStatus} />
      <p className="rounded-xl bg-neutral-50 px-3 py-2.5 text-[13px] text-neutral-600">
        {booking.bookingStatus === 0 ? "Phòng khám sẽ xác nhận lịch sớm. " : ""}Vui lòng đến trước 10 phút để làm thủ tục.
      </p>
    </section>
  );
}
