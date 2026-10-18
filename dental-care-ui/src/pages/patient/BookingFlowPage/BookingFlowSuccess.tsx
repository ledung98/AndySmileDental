import { Check, CalendarDays, RotateCcw, Home, Clipboard } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { BookingResult } from "../../../api/bookingPublicApi";
import { fmtTime } from "./bookingFlowConstants";
import BookingFlowReveal from "./BookingFlowReveal";

interface BookingFlowSuccessProps {
  bookingResult: BookingResult;
}

export default function BookingFlowSuccess({ bookingResult }: BookingFlowSuccessProps) {
  const navigate = useNavigate();

  const dateStr = new Date(bookingResult.workDate + "T00:00:00").toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  // Link thêm vào Google Calendar — chỉ dùng startTime, đặt cứng 30 phút cho endTime làmốc calendar
  const startDt = bookingResult.workDate.replace(/-/g, "") + "T" +
    bookingResult.startTime.replace(/:/g, "").slice(0, 6);
  const endDt = (() => {
    const [h, m] = bookingResult.startTime.split(":").map(Number);
    const totalMin = h * 60 + m + 30;
    const eh = Math.floor(totalMin / 60).toString().padStart(2, "0");
    const em = (totalMin % 60).toString().padStart(2, "0");
    return bookingResult.workDate.replace(/-/g, "") + "T" + eh + em + "00";
  })();
  const calendarUrl =
    `https://calendar.google.com/calendar/render?action=TEMPLATE` +
    `&text=${encodeURIComponent("Khám nha khoa - " + bookingResult.serviceName)}` +
    `&dates=${startDt}/${endDt}` +
    `&details=${encodeURIComponent("Bác sĩ: " + bookingResult.doctorName + "\nMã lịch: " + bookingResult.bookingCode)}`;

  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="max-w-lg mx-auto py-12 px-4 space-y-5">

        {/* Icon thành công + tiêu đề */}
        <BookingFlowReveal>
          <div className="text-center space-y-3">
            <div className="w-20 h-20 rounded-full bg-dental-100 border-4 border-dental-200 flex items-center justify-center mx-auto shadow-sm animate-bounce">
              <Check size={36} className="text-dental-600" strokeWidth={2.5} />
            </div>
            <h2 className="text-2xl font-medium text-neutral-900">Đặt lịch thành công!</h2>
            <p className="text-sm text-neutral-500 max-w-xs mx-auto">
              Phòng khám sẽ liên hệ xác nhận lịch hẹn sớm nhất có thể.
            </p>
          </div>
        </BookingFlowReveal>

        {/* Chi tiết lịch hẹn */}
        <BookingFlowReveal delay={100}>
          <div className="card rounded-2xl text-left space-y-3 text-sm">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
              <p className="font-medium text-neutral-700">Chi tiết lịch hẹn</p>
              <span className="badge badge-success text-[10px]">{bookingResult.bookingCode}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-400">Bệnh nhân</span>
              <span className="font-medium text-neutral-800">{bookingResult.patientName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-400">Dịch vụ</span>
              <span className="text-neutral-700">{bookingResult.serviceName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-400">Bác sĩ</span>
              <span className="text-neutral-700">{bookingResult.doctorName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-400">Ngày khám</span>
              <span className="font-medium text-neutral-800">{dateStr}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-400">Giờ</span>
              <span className="font-medium text-dental-700">
                {fmtTime(bookingResult.startTime)}
              </span>
            </div>
            {bookingResult.roomName && (
              <div className="flex justify-between">
                <span className="text-neutral-400">Phòng</span>
                <span className="text-neutral-700">{bookingResult.roomName}</span>
              </div>
            )}
          </div>
        </BookingFlowReveal>

        {/* Thêm vào Google Calendar */}
        <BookingFlowReveal delay={160}>
          <a
            href={calendarUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full rounded-xl border border-neutral-200 bg-white hover:border-dental-200 hover:bg-dental-50/30 py-2.5 text-sm font-medium text-neutral-700 transition-colors"
          >
            <CalendarDays size={15} className="text-dental-500" />
            Thêm vào Google Calendar
          </a>
        </BookingFlowReveal>

        {/* Checklist chuẩn bị trước khi đến */}
        <BookingFlowReveal delay={200}>
          <div className="rounded-2xl border border-dashed border-dental-200 bg-dental-50/40 px-5 py-4">
            <div className="flex items-center gap-2 mb-3">
              <Clipboard size={15} className="text-dental-500 shrink-0" />
              <p className="text-sm font-medium text-dental-800">Chuẩn bị trước khi đến khám</p>
            </div>
            <ul className="space-y-1.5 text-xs text-neutral-600">
              <li className="flex items-start gap-2">
                <Check size={12} className="text-dental-500 mt-0.5 shrink-0" />
                <span>Mang theo CMND / CCCD hoặc thẻ bảo hiểm y tế (nếu có)</span>
              </li>
              <li className="flex items-start gap-2">
                <Check size={12} className="text-dental-500 mt-0.5 shrink-0" />
                <span>Đến trước giờ hẹn 10 phút để hoàn tất thủ tục đăng ký</span>
              </li>
              <li className="flex items-start gap-2">
                <Check size={12} className="text-dental-500 mt-0.5 shrink-0" />
                <span>Thông báo cho phòng khám nếu cần đổi hoặc hủy lịch trước 2 giờ</span>
              </li>
            </ul>
          </div>
        </BookingFlowReveal>

        {/* Action buttons */}
        <BookingFlowReveal delay={240}>
          <div className="space-y-2.5">
            <button
              className="btn btn-primary w-full"
              onClick={() => navigate("/patient/bookings")}
            >
              <CalendarDays size={15} />
              Xem lịch hẹn của tôi
            </button>
            <div className="flex gap-2.5">
              <button
                className="btn btn-secondary flex-1"
                onClick={() => navigate("/booking")}
              >
                <RotateCcw size={14} /> Đặt lịch mới
              </button>
              <button
                className="btn btn-secondary flex-1"
                onClick={() => navigate("/")}
              >
                <Home size={14} /> Trang chủ
              </button>
            </div>
          </div>
        </BookingFlowReveal>

      </div>
    </div>
  );
}
