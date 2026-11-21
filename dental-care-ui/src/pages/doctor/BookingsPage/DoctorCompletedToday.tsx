import { useState } from "react";
import { ChevronDown, CheckCircle2, FilePenLine, ReceiptText } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { BookingTaskResponse } from "../../../api/doctorBookingApi";
import { fmtTime } from "./bookingsUtils";

interface DoctorCompletedTodayProps {
  tasks: BookingTaskResponse[];
}

// Gom các ca đã bàn giao hoặc hoàn tất để khu vực hàng đợi chính chỉ giữ công việc đang hoạt động.
export default function DoctorCompletedToday({ tasks }: DoctorCompletedTodayProps) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  if (tasks.length === 0) return null;

  return (
    <section className="card p-0 overflow-hidden">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-surface-subtle"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
            <CheckCircle2 size={19} />
          </span>
          <div>
            <h2 className="font-medium text-neutral-900">Đã khám và bàn giao hôm nay</h2>
            <p className="mt-0.5 text-sm text-neutral-500">
              {tasks.length} ca, mở lại để xem hoặc bổ sung hồ sơ trong thời gian cho phép
            </p>
          </div>
        </div>
        <ChevronDown size={18} className={`text-neutral-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="border-t border-neutral-100 px-5 pb-4">
          {tasks.map((task) => {
            const waitingPayment = task.bookingStatus === 7;
            const needsNewInvoice = waitingPayment && task.collectionFlow == null;
            return (
              <div key={task.bookingId} className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 py-3 last:border-b-0">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${waitingPayment ? "bg-amber-50 text-amber-600" : "bg-teal-50 text-teal-600"}`}>
                    {waitingPayment ? <ReceiptText size={17} /> : <CheckCircle2 size={17} />}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-neutral-900">{task.patientName}</p>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      {fmtTime(task.startTime)} · {task.serviceName} · {task.bookingCode}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`badge ${waitingPayment ? "badge-warning" : "badge-success"}`}>
                    {needsNewInvoice ? "Cần lập lại khoản thu"
                      : waitingPayment ? "Đã bàn giao quầy" : "Đã hoàn tất"}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary inline-flex items-center gap-1.5 text-xs"
                    onClick={() => navigate(`/doctor/bookings/${task.bookingId}`)}
                  >
                    <FilePenLine size={14} />
                    {needsNewInvoice ? "Lập khoản thu" : waitingPayment ? "Xem hồ sơ" : "Xem hoặc bổ sung"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
