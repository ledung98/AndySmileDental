// Cột trái: thông tin cá nhân read-only và lịch làm việc tuần này
import { useNavigate } from "react-router-dom";
import type { StaffResponse, DoctorScheduleResponse } from "../../../types/doctor";
import { formatDate, getCurrentWeekDays } from "./profileUtils";

interface ProfileInfoPanelProps {
  profile: StaffResponse;
  weekSlots: DoctorScheduleResponse[];
}

const DAY_LABEL = ["T2", "T3", "T4", "T5", "T6"];

export default function ProfileInfoPanel({ profile, weekSlots }: ProfileInfoPanelProps) {
  const navigate = useNavigate();
  const weekDays = getCurrentWeekDays();

  // Nhóm slot theo ngày để render lưới
  const slotByDay: Record<string, DoctorScheduleResponse[]> = {};
  weekDays.forEach((d) => { slotByDay[d] = []; });
  weekSlots.forEach((s) => { if (slotByDay[s.workDate]) slotByDay[s.workDate].push(s); });
  const maxRows = Math.max(...weekDays.map((d) => slotByDay[d].length), 1);
  const gridRows = Math.min(maxRows, 3);

  return (
    <div className="space-y-3">
      {/* Thông tin cá nhân — Admin quản lý, bác sĩ chỉ xem */}
      <div className="card">
        <div className="text-sm font-medium text-neutral-700 mb-3">
          Thông tin cá nhân
        </div>
        {[
          { label: "Điện thoại", value: profile.phoneNumber },
          { label: "Email",      value: profile.email ?? "—" },
          { label: "Giới tính",  value: profile.genderName },
          { label: "Ngày sinh",  value: profile.dateOfBirth ? formatDate(profile.dateOfBirth) : "—" },
          { label: "Vào làm",    value: profile.hireDate    ? formatDate(profile.hireDate)    : "—" },
        ].map(({ label, value }) => (
          <div key={label}
            className="flex justify-between gap-2 py-2 border-b border-neutral-100 last:border-0">
            <span className="text-xs text-neutral-500 shrink-0">{label}</span>
            <span className="text-xs text-neutral-800 text-right break-all">{value}</span>
          </div>
        ))}
        <p className="text-xs text-neutral-400 pt-2">
          Liên hệ Admin để chỉnh sửa thông tin trên.
        </p>
      </div>

      {/* Lịch slot tuần này */}
      <div className="card">
        <div className="text-sm font-medium text-neutral-700 mb-3">
          Lịch tuần này
        </div>
        <div className="grid grid-cols-5 gap-1 mb-1">
          {DAY_LABEL.map((d) => (
            <div key={d} className="text-xs text-center text-neutral-400">{d}</div>
          ))}
        </div>
        {weekSlots.length === 0 ? (
          <div className="text-xs text-neutral-400 text-center py-3">Chưa có khung giờ tuần này</div>
        ) : (
          Array.from({ length: gridRows }, (_, row) => (
            <div key={row} className="grid grid-cols-5 gap-1 mb-1">
              {weekDays.map((day) => {
                const slot = slotByDay[day][row];
                if (!slot) return <div key={day} className="h-8" />;
                const isFull = slot.currentSlots >= slot.maxSlots;
                // Diện tích bấm đủ rộng trên mobile: min-h-8 thay h-7, text-xs thay text-[9px]
                return (
                  <button key={slot.doctorScheduleId}
                    title={`${slot.startTime.slice(0, 5)} — ${slot.currentSlots}/${slot.maxSlots} chỗ đã đặt`}
                    onClick={() => navigate("/doctor/schedule")}
                    className={`rounded-lg py-1.5 px-0.5 text-center cursor-pointer border-0 leading-tight min-h-8 ${
                      isFull ? "bg-neutral-100 text-neutral-500" : "bg-dental-50 text-dental-700"
                    }`}
                    style={{ fontSize: "10px" }}>
                    {slot.startTime.slice(0, 5)}<br />{isFull ? "Đầy" : `${slot.maxSlots - slot.currentSlots}c`}
                  </button>
                );
              })}
            </div>
          ))
        )}
        <button
          className="w-full mt-2 text-center bg-transparent border-0 cursor-pointer text-[11px] font-medium text-dental-600 hover:text-dental-700 hover:underline"
          onClick={() => navigate("/doctor/schedule")}>
          Xem toàn bộ lịch →
        </button>
      </div>
    </div>
  );
}
