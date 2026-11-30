// Tab Tổng quan — Admin xem nhanh tình trạng bác sĩ: stats tuần, slot hôm nay, booking sắp tới
import { useState, useCallback } from "react";
import { Calendar, Clock, Users, CheckCircle, XCircle, AlertCircle, TrendingUp } from "lucide-react";
import { getAdminDoctorWeeklyStats, getAdminDoctorSchedulesByRange } from "../../../../api/scheduleApi";
import { getAdminBookingsByDoctorRange } from "../../../../api/bookingApi";
import type { DoctorWeeklyStats, DoctorScheduleResponse } from "../../../../api/scheduleApi";
import type { BookingItem } from "../../../../types/booking";
import useAutoLoad from "../../../../hooks/useAutoLoad";

// Màu badge trạng thái booking
const BOOKING_STATUS_BADGE: Record<number, string> = {
  0: "badge-warning",
  1: "badge-success",
  2: "bg-teal-50 text-teal-700",
  3: "bg-dental-primary/10 text-dental-primary",
  4: "badge-success",
  5: "badge-danger",
  6: "bg-neutral-100 text-neutral-500",
  7: "badge-warning",
};

function toLocalDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Tính thứ Hai đầu tuần và Chủ Nhật cuối tuần chứa ngày d
function getWeekBounds(d: Date): { fromDate: string; toDate: string } {
  const day = d.getDay(); // 0 = CN, 1 = T2 ...
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(d);
  mon.setDate(d.getDate() + diffToMon);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  return { fromDate: toLocalDateStr(mon), toDate: toLocalDateStr(sun) };
}

function formatTime(t: string | null | undefined) {
  if (!t) return "?";
  return t.slice(0, 5);
}

// Tính thời lượng slot (phút -> giờ hiển thị)
function calcDuration(start: string, end: string): string {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const mins = (eh * 60 + em) - (sh * 60 + sm);
  if (mins <= 0) return "?";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h} giờ` : `${h}g${m}p`;
}

interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  sub?: string;
  highlight?: boolean;
}

function StatCard({ icon, label, value, sub, highlight }: StatCardProps) {
  return (
    <div className={`card p-4 flex items-start gap-3 ${highlight ? "border-teal-200 bg-teal-50/30" : ""}`}>
      <div className={`p-2 rounded-xl ${highlight ? "bg-teal-100 text-teal-600" : "bg-neutral-100 text-neutral-500"}`}>
        {icon}
      </div>
      <div>
        <p className="text-xs text-neutral-400">{label}</p>
        <p className={`text-2xl font-medium mt-0.5 ${highlight ? "text-teal-700" : "text-neutral-800"}`}>{value}</p>
        {sub && <p className="text-xs text-neutral-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

interface Props {
  staffId: string;
  onGoToBookings?: () => void;
}

export default function DoctorOverviewTab({ staffId, onGoToBookings }: Props) {
  const today = toLocalDateStr(new Date());
  const { fromDate, toDate } = getWeekBounds(new Date());

  const [stats, setStats] = useState<DoctorWeeklyStats | null>(null);
  const [todaySlots, setTodaySlots] = useState<DoctorScheduleResponse[]>([]);
  const [upcomingBookings, setUpcomingBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    if (!staffId) return;
    setLoading(true);
    try {
      // Gọi song song 3 nguồn dữ liệu để tối ưu tốc độ
      const [statsRes, slotsRes, bookingsRes] = await Promise.allSettled([
        getAdminDoctorWeeklyStats(staffId, fromDate, toDate),
        getAdminDoctorSchedulesByRange(staffId, today, today),
        getAdminBookingsByDoctorRange({
          staffId,
          fromDate: today,
          toDate: toDate,
          page: 0,
          size: 5,
        }),
      ]);

      if (statsRes.status === "fulfilled") setStats(statsRes.value);
      if (slotsRes.status === "fulfilled") setTodaySlots(slotsRes.value ?? []);
      if (bookingsRes.status === "fulfilled") {
        const data = bookingsRes.value.data.data;
        setUpcomingBookings(data.content ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [staffId, fromDate, toDate, today]);

  useAutoLoad(fetchAll);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-24 bg-neutral-100 rounded-2xl" />
          ))}
        </div>
        <div className="h-40 bg-neutral-100 rounded-2xl" />
        <div className="h-40 bg-neutral-100 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Dải thời gian đang xem */}
      <p className="text-xs text-neutral-400">
        Thống kê tuần: {fromDate} đến {toDate}
      </p>

      {/* Grid 6 stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <StatCard
          icon={<Clock size={18} />}
          label="Giờ làm việc tuần này"
          value={stats ? `${stats.totalWorkHours}h` : "—"}
          sub={stats ? `${stats.totalSchedules} ca, ${stats.workDays} ngày` : undefined}
          highlight
        />
        <StatCard
          icon={<Users size={18} />}
          label="Lịch hẹn tuần này"
          value={stats?.totalBookings ?? "—"}
        />
        <StatCard
          icon={<CheckCircle size={18} />}
          label="Hoàn thành"
          value={stats?.bookingDone ?? "—"}
        />
        <StatCard
          icon={<TrendingUp size={18} />}
          label="Đang chờ / xác nhận"
          value={stats ? (stats.bookingPending + stats.bookingConfirmed) : "—"}
        />
        <StatCard
          icon={<XCircle size={18} />}
          label="Đã huỷ"
          value={stats?.bookingCancelled ?? "—"}
        />
        <StatCard
          icon={<AlertCircle size={18} />}
          label="Không đến"
          value={stats?.bookingNoShow ?? "—"}
        />
      </div>

      {/* Lịch làm việc hôm nay */}
      <div className="card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Calendar size={16} className="text-teal-600" />
          <h2 className="text-sm font-medium text-neutral-700">Lịch làm việc hôm nay ({today})</h2>
        </div>

        {todaySlots.length === 0 ? (
          <p className="text-sm text-neutral-400 py-4 text-center">Không có ca làm việc nào hôm nay</p>
        ) : (
          <div className="space-y-2">
            {todaySlots.map((s) => {
              const duration = calcDuration(s.startTime, s.endTime);
              return (
                <div key={s.doctorScheduleId} className="flex items-center gap-4 p-3 bg-neutral-50 rounded-xl border border-neutral-100">
                  {/* Dải thời gian */}
                  <div className="shrink-0 text-center min-w-24">
                    <p className="text-sm font-medium text-neutral-800">
                      {formatTime(s.startTime)} – {formatTime(s.endTime)}
                    </p>
                    <p className="text-xs text-neutral-400">{duration}</p>
                  </div>

                  {/* Phòng và dịch vụ */}
                  <div className="flex-1">
                    <p className="text-sm text-neutral-700">{s.roomName ?? "Chưa có phòng"}</p>
                    <p className="text-xs text-neutral-400">{s.serviceName}</p>
                  </div>

                  {/* Số booking trong slot */}
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-medium text-neutral-800">{s.currentSlots} / {s.maxSlots}</p>
                    <p className="text-xs text-neutral-400">booking</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Booking sắp tới */}
      <div className="card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users size={16} className="text-teal-600" />
            <h2 className="text-sm font-medium text-neutral-700">5 lịch hẹn sắp tới</h2>
          </div>
          {onGoToBookings && (
            <button
              className="btn btn-secondary text-xs"
              onClick={onGoToBookings}
            >
              Xem tất cả lịch hẹn
            </button>
          )}
        </div>

        {upcomingBookings.length === 0 ? (
          <p className="text-sm text-neutral-400 py-4 text-center">Không có booking sắp tới</p>
        ) : (
          <div className="space-y-2">
            {upcomingBookings.map((b) => (
              <div key={b.bookingId} className="flex items-center gap-4 p-3 bg-neutral-50 rounded-xl border border-neutral-100">
                {/* Ngày giờ */}
                <div className="shrink-0 min-w-28">
                  <p className="text-sm font-medium text-neutral-800">{formatTime(b.startTime)}</p>
                  <p className="text-xs text-neutral-400">{b.workDate}</p>
                </div>

                {/* Bệnh nhân và dịch vụ */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-neutral-800 truncate">{b.patientName}</p>
                  <p className="text-xs text-neutral-400 truncate">{b.serviceName}</p>
                </div>

                {/* Badge trạng thái */}
                <span className={`badge shrink-0 ${BOOKING_STATUS_BADGE[b.bookingStatus] ?? "bg-neutral-100"}`}>
                  {b.bookingStatusLabel}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
