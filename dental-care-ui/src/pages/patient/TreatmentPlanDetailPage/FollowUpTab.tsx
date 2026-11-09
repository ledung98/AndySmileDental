// FollowUpTab: tab "Kiểm tra định kỳ"
// Hiển thị danh sách booking FOLLOW_UP liên kết với TreatmentPlan này.
// bookingType === 2 là FOLLOW_UP. Nếu chưa có lịch nào thì hiển thị empty state.

import { CalendarDays, Link2 } from "lucide-react";
import type { BookingResult } from "../../../api/bookingPublicApi";

interface FollowUpTabProps {
  followUps: BookingResult[];
}

const fmtDate = (iso: string | null | undefined): string => {
  if (!iso) return "Chưa xác định";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("vi-VN");
};

const fmtTime = (t?: string): string => t?.slice(0, 5) ?? "";

export default function FollowUpTab({ followUps }: FollowUpTabProps) {
  if (followUps.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center space-y-2">
      <div className="w-10 h-10 rounded-full bg-neutral-100 mx-auto flex items-center justify-center">
        <Link2 size={20} className="text-neutral-400" />
        </div>
      <p className="text-sm text-neutral-400">Chưa có lịch kiểm tra định kỳ nào được hẹn</p>
    </div>
    );
  }

  return (
    <div className="space-y-3">
      {followUps.map(b => (
        <div key={b.bookingId} className="card p-4 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-sm font-medium text-neutral-700">{b.bookingCode}</p>
            <span
              className={[
                "badge text-xs",
                b.bookingStatus === 4
                  ? "badge-success"
                  : b.bookingStatus === 5
                  ? "badge-danger"
                  : "badge-warning",
              ].join(" ")}
            >
              {b.bookingStatusName}
            </span>
          </div>
          <div className="text-xs text-neutral-500 space-y-1">
            <p className="flex items-center gap-1">
              <CalendarDays size={11} />
              {fmtDate(b.workDate)} — {fmtTime(b.startTime)} đến {fmtTime(b.endTime)}
            </p>
            <p>Bác sĩ: {b.doctorName ?? "Chưa phân công"}</p>
            <p>Dịch vụ: {b.serviceName}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
