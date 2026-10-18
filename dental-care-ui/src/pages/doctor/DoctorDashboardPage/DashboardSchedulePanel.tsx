// Panel lịch làm việc hôm nay: danh sách slot, số chỗ còn, link sang trang lịch
import { useNavigate } from "react-router-dom";
import type { DoctorScheduleResponse } from "../../../types/doctor";
import { fmtTime } from "./dashboardUtils";

interface DashboardSchedulePanelProps {
  todaySlots: DoctorScheduleResponse[];
}

export default function DashboardSchedulePanel({ todaySlots }: DashboardSchedulePanelProps) {
  const navigate = useNavigate();

  return (
    <div className="card">
      <div className="text-sm font-medium text-neutral-700 mb-3">Lịch làm việc hôm nay</div>

      {todaySlots.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-6 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 mx-auto mb-2">
            <i className="ph-duotone ph-calendar-blank text-xl text-neutral-400" />
          </div>
          <p className="text-sm text-neutral-400">Chưa có slot nào hôm nay</p>
        </div>
      ) : (
        <div className="space-y-2">
          {todaySlots
            .slice()
            .sort((a, b) => a.startTime.localeCompare(b.startTime))
            .map((s) => {
              const isFull = s.currentSlots >= s.maxSlots;
              return (
                <button
                  key={s.doctorScheduleId}
                  onClick={() => navigate("/doctor/schedule")}
                  className="w-full text-left flex items-center justify-between px-3 py-2 rounded-xl border border-neutral-100 hover:bg-neutral-50 cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-medium text-neutral-800">
                      {fmtTime(s.startTime)} – {fmtTime(s.endTime)}
                    </div>
                    <div className="text-xs text-neutral-500">{s.serviceName}</div>
                  </div>
                  <span className={`badge ${isFull ? "badge-neutral" : "badge-success"}`}>
                    {isFull ? "Đầy" : `${s.maxSlots - s.currentSlots} chỗ`}
                  </span>
                </button>
              );
            })}
        </div>
      )}

      <button
        className="w-full mt-3 text-center bg-transparent border-0 cursor-pointer text-xs font-medium text-dental-600 hover:text-dental-700 hover:underline"
        onClick={() => navigate("/doctor/schedule")}
      >
        Xem toàn bộ lịch →
      </button>
    </div>
  );
}
