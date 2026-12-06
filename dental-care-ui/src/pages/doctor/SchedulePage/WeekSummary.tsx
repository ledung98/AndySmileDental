// Hien thi thong ke tong gio lam viec trong tuan chua ngay dang chon
import type { DoctorScheduleResponse } from "../../../api/scheduleApi";
import { getWeekRange, toISODate, fmtDateShort } from "./constants";

interface WeekSummaryProps {
  selectedDate: Date | null;
  schedules: DoctorScheduleResponse[];
}

export function WeekSummary({ selectedDate, schedules }: WeekSummaryProps) {
  if (!selectedDate) return null;

  const { start, end } = getWeekRange(selectedDate);
  const startStr = toISODate(start);
  const endStr = toISODate(end);

  const weekSlots = schedules.filter((s) => s.workDate >= startStr && s.workDate <= endStr);

  // Tinh tong gio: moi slot = 30 phut = 0.5h
  const totalHours = weekSlots.length * 0.5;
  const totalPatients = weekSlots.reduce((sum, s) => sum + s.maxSlots, 0);
  const approvedSlots = weekSlots.filter((s) => s.confirmStatus === 2).length;
  const pendingSlots = weekSlots.filter((s) => s.confirmStatus === 1).length;
  const rejectedSlots = weekSlots.filter((s) => s.confirmStatus === 3).length;

  return (
    <div className="card p-4">
      <p className="text-xs font-medium text-muted uppercase tracking-wide mb-3">
        Tuần {fmtDateShort(start)} – {fmtDateShort(end)}/{end.getFullYear()}
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="text-center">
          <p className="text-lg font-medium text-ink">{totalHours}h</p>
          <p className="text-xs text-muted mt-0.5">Tổng giờ đăng ký</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-medium text-ink">{weekSlots.length}</p>
          <p className="text-xs text-muted mt-0.5">Số khung giờ</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-medium text-ink">{totalPatients}</p>
          <p className="text-xs text-muted mt-0.5">Tổng BN có thể nhận</p>
        </div>
        <div className="text-center space-y-1">
          {approvedSlots > 0 && (
            <p className="text-xs text-brand">{approvedSlots} đã duyệt</p>
          )}
          {pendingSlots > 0 && (
            <p className="text-xs text-warning">{pendingSlots} chờ duyệt</p>
          )}
          {rejectedSlots > 0 && (
            <p className="text-xs text-danger">{rejectedSlots} bị từ chối</p>
          )}
          {weekSlots.length === 0 && (
            <p className="text-xs text-placeholder">Chưa có khung giờ</p>
          )}
        </div>
      </div>
    </div>
  );
}
