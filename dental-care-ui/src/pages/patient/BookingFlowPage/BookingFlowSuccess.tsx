import { useState } from "react";
import { Check, CalendarDays, RotateCcw, Home, Clipboard, Copy, UserPlus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { fmtTimeRange } from "./bookingFlowDates";
import type { BookingResult } from "../../../api/bookingPublicApi";
import BookingFlowReveal from "./BookingFlowReveal";

interface BookingFlowSuccessProps {
  bookingResult: BookingResult;
  // Thời lượng dịch vụ (phút) để tính giờ kết thúc thật cho Google Calendar
  durationMinutes?: number;
  // Đưa luồng đặt lịch về bước 1; navigate("/booking") không remount vì đang ở đúng route này
  onRestart: () => void;
  // Đặt cùng khung giờ cho người thân: về bước xác nhận, chọn hồ sơ khác
  onBookForOther: () => void;
}

export default function BookingFlowSuccess({ bookingResult, durationMinutes, onRestart, onBookForOther }: BookingFlowSuccessProps) {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  // Sao chép mã lịch hẹn để đưa lễ tân hoặc gửi cho người thân
  // Clipboard API cần trang HTTPS và quyền của trình duyệt; không có thì dùng cách chọn chữ rồi copy
  const copyCode = async () => {
    const code = bookingResult.bookingCode;
    let ok: boolean;
    try {
      await navigator.clipboard.writeText(code);
      ok = true;
    } catch {
      const area = document.createElement("textarea");
      area.value = code;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      document.body.removeChild(area);
    }
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error("Không sao chép được, hãy ghi lại mã lịch hẹn");
    }
  };
  const timeRange = fmtTimeRange(bookingResult.startTime, bookingResult.endTime, durationMinutes);

  const dateStr = new Date(bookingResult.workDate + "T00:00:00").toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  // Link thêm vào Google Calendar: giờ kết thúc lấy từ khung giờ; thiếu thì cộng thời lượng dịch vụ (mặc định 30 phút)
  const calendarMinutes = durationMinutes && durationMinutes > 0 ? durationMinutes : 30;
  const startDt = bookingResult.workDate.replace(/-/g, "") + "T" +
    bookingResult.startTime.replace(/:/g, "").slice(0, 6);
  const endDt = (() => {
    if (bookingResult.endTime) {
      return bookingResult.workDate.replace(/-/g, "") + "T" + bookingResult.endTime.replace(/:/g, "").slice(0, 4) + "00";
    }
    const [h, m] = bookingResult.startTime.split(":").map(Number);
    const totalMin = Math.min(h * 60 + m + calendarMinutes, 23 * 60 + 59);
    const eh = Math.floor(totalMin / 60).toString().padStart(2, "0");
    const em = (totalMin % 60).toString().padStart(2, "0");
    return bookingResult.workDate.replace(/-/g, "") + "T" + eh + em + "00";
  })();
  const calendarUrl =
    `https://calendar.google.com/calendar/render?action=TEMPLATE` +
    `&text=${encodeURIComponent("Khám nha khoa - " + bookingResult.serviceName)}` +
    `&dates=${startDt}/${endDt}` +
    `&details=${encodeURIComponent("Bác sĩ: " + bookingResult.doctorName + "\nMã lịch: " + bookingResult.bookingCode)}` +
    `&ctz=Asia/Ho_Chi_Minh`;

  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="max-w-lg mx-auto py-12 px-4 space-y-5">

        {/* Icon thành công + tiêu đề */}
        <BookingFlowReveal>
          <div className="text-center space-y-3">
            <div className="w-20 h-20 rounded-full bg-dental-100 border-4 border-dental-200 flex items-center justify-center mx-auto shadow-sm motion-safe:animate-bounce">
              <Check size={36} className="text-dental-600" strokeWidth={2.5} />
            </div>
            <h2 className="text-2xl font-medium text-neutral-900">Đặt lịch thành công!</h2>
            <p className="text-sm text-neutral-500 max-w-xs mx-auto">
              Phòng khám đã ghi nhận lịch hẹn. Thông báo xác nhận đã gửi vào mục Thông báo của bạn.
            </p>
          </div>
        </BookingFlowReveal>

        {/* Chi tiết lịch hẹn */}
        <BookingFlowReveal delay={100}>
          <div className="card rounded-2xl text-left space-y-3 text-sm">
            {/* Mã lịch hẹn lớn, có nút sao chép: đưa mã này cho lễ tân khi đến */}
            <div className="pb-3 border-b border-neutral-100">
              <p className="text-xs text-neutral-500">Mã lịch hẹn</p>
              <div className="flex items-center justify-between gap-3 mt-1">
                <span className="text-xl font-semibold tracking-wide text-neutral-900 tabular-nums">
                  {bookingResult.bookingCode}
                </span>
                <button type="button" className="btn btn-secondary text-xs min-h-9" onClick={copyCode}>
                  {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                  {copied ? "Đã sao chép" : "Sao chép"}
                </button>
              </div>
              <p className="text-xs text-neutral-500 mt-1.5">Đưa mã này cho lễ tân khi đến khám.</p>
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
              <span className="font-medium text-dental-700 dark:text-dental-200 tabular-nums">{timeRange}</span>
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
                <span>Nếu không đến được, hãy huỷ lịch trong mục Lịch hẹn của tôi để nhường chỗ cho người khác</span>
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
            <button type="button" className="btn btn-secondary w-full" onClick={onBookForOther}>
              <UserPlus size={14} /> Đặt cùng giờ cho người thân
            </button>
            <div className="flex gap-2.5">
              <button
                type="button"
                className="btn btn-secondary flex-1"
                onClick={onRestart}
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
