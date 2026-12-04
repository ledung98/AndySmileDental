// Trang quản lý lịch làm việc của bác sĩ — calendar theo tháng, tạo slot hàng loạt, sửa/xoá/khoá slot
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import {
  getMySchedules,
  type DoctorScheduleResponse,
  type BatchScheduleResult,
} from "../../../api/scheduleApi";
import { getRooms } from "../../../api/roomApi";
import type { RoomResponse } from "../../../types/room";
import { getMyDoctorProfile } from "../../../api/doctorApi";
import api from "../../../api/axios";
import type { ApiResponse } from "../../../types/common";
import type { PageResponse } from "../../../types/common";
import { getErrorMessage } from "../../../utils/errorUtils";
import {
  buildCalendarDays,
  toISODate,
  isToday,
  SESSION_COLOR,
  SESSION_LABEL_SHORT,
  getSessionOfSlot,
} from "./constants";
import { WeekSummary } from "./WeekSummary";
import { DaySlotPanel } from "./DaySlotPanel";
import type { ServiceOption } from "../../../types/serviceOption";
import { BatchSlotModal } from "./BatchSlotModal";
import { EditSlotModal } from "./EditSlotModal";
import { isExamFeeService } from "../../../utils/examFee";

export default function SchedulePage() {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<Date | null>(today);
  const [schedules, setSchedules] = useState<DoctorScheduleResponse[]>([]);
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [rooms, setRooms] = useState<RoomResponse[]>([]);
  const [doctorDepartmentId, setDoctorDepartmentId] = useState<number | null>(null);
  const [doctorDepartmentName, setDoctorDepartmentName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<DoctorScheduleResponse | null>(null);

  // Tải danh sách slot theo tháng đang xem
  const fetchSchedules = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getMySchedules(viewYear, viewMonth);
      setSchedules(res ?? []);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải lịch làm việc"));
    } finally {
      setLoading(false);
    }
  }, [viewYear, viewMonth]);

  useEffect(() => {
    let active = true;
    const run = async () => { if (active) await fetchSchedules(); };
    run();
    return () => { active = false; };
  }, [fetchSchedules]);

  // Lấy thông tin khoa của bác sĩ để lọc dịch vụ và phòng
  useEffect(() => {
    let isMounted = true;
    const loadProfile = async () => {
      try {
        const res = await getMyDoctorProfile();
        if (isMounted) {
          setDoctorDepartmentId(res.data.data?.departmentId ?? null);
          setDoctorDepartmentName(res.data.data?.departmentName ?? null);
        }
      } catch (err) {
        console.error("Fetch doctor profile failed", err);
      }
    };
    loadProfile();
    return () => { isMounted = false; };
  }, []);

  // Tải danh sách dịch vụ theo khoa và dịch vụ tư vấn (CONSULTATION)
  useEffect(() => {
    if (doctorDepartmentId === null) return;
    let isMounted = true;
    const loadData = async () => {
      try {
        const [deptRes, consultRes] = await Promise.all([
          api.get<ApiResponse<PageResponse<ServiceOption>>>("/admin/services", {
            params: { isActive: true, size: 100, departmentId: doctorDepartmentId },
          }),
          api.get<ApiResponse<PageResponse<ServiceOption>>>("/admin/services", {
            params: { isActive: true, size: 100, serviceType: 3 },
          }),
        ]);
        if (!isMounted) return;
        const deptServices = deptRes.data.data?.content ?? [];
        const consultServices = consultRes.data.data?.content ?? [];
        const merged = [...deptServices];
        for (const c of consultServices) {
          if (!merged.some((s) => s.serviceId === c.serviceId)) merged.push(c);
        }
        merged.sort((a, b) => a.serviceName.localeCompare(b.serviceName));
        // Không mở lịch khám theo dịch vụ Phí khám, tránh bệnh nhân đặt được khung giờ cho nó
        setServices(merged.filter((s) => !isExamFeeService(s)));
      } catch (err) {
        console.error("Fetch services failed", err);
      }
    };
    loadData();
    return () => { isMounted = false; };
  }, [doctorDepartmentId]);

  // Tải danh sách phòng theo khoa
  useEffect(() => {
    if (doctorDepartmentId === null) return;
    let isMounted = true;
    const loadRooms = async () => {
      try {
        const res = await getRooms({ active: true, size: 100, departmentId: doctorDepartmentId });
        if (isMounted) setRooms(res.data.data?.content ?? []);
      } catch (err) {
        console.error("Fetch rooms failed", err);
      }
    };
    loadRooms();
    return () => { isMounted = false; };
  }, [doctorDepartmentId]);

  const prevMonth = () => {
    if (viewMonth === 1) { setViewYear((y) => y - 1); setViewMonth(12); }
    else setViewMonth((m) => m - 1);
    setSelectedDate(null);
  };

  const nextMonth = () => {
    if (viewMonth === 12) { setViewYear((y) => y + 1); setViewMonth(1); }
    else setViewMonth((m) => m + 1);
    setSelectedDate(null);
  };

  const handleBatchSaved = (result: BatchScheduleResult) => {
    if (result.created.length > 0)
      toast.success(`Tạo ${result.created.length} slot thành công, đang chờ Admin duyệt`);
    if (result.skipped.length > 0)
      toast.warning(`Bỏ qua ${result.skipped.length} slot bị trùng giờ`);
    fetchSchedules();
  };

  const handleDeleted = (id: string) =>
    setSchedules((prev) => prev.filter((s) => s.doctorScheduleId !== id));

  const handleLocked = (id: string) =>
    setSchedules((prev) =>
      prev.map((s) => s.doctorScheduleId === id ? { ...s, status: 2 } : s)
    );

  const calendarDays = buildCalendarDays(viewYear, viewMonth);
  const weekdayLabels = ["T2","T3","T4","T5","T6","T7","CN"];
  const monthNames = ["","Tháng 1","Tháng 2","Tháng 3","Tháng 4","Tháng 5","Tháng 6","Tháng 7","Tháng 8","Tháng 9","Tháng 10","Tháng 11","Tháng 12"];
  const rejectedCount = schedules.filter((s) => s.confirmStatus === 3).length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Lịch làm việc</h1>
          <p className="page-subtitle">Quản lý và đăng ký ca khám của bạn</p>
        </div>
      </div>

      {rejectedCount > 0 && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:border-red-900 dark:text-red-400">
          Tháng này có <span className="font-medium">{rejectedCount} khung giờ bị từ chối</span> bởi người quản trị. Mở từng ngày có dấu đỏ để xem lý do và đăng ký lại nếu cần.
        </div>
      )}

      <WeekSummary selectedDate={selectedDate} schedules={schedules} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Calendar tháng — chiếm 2 cột */}
        <div className="lg:col-span-2 card p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <button onClick={prevMonth} className="btn btn-secondary text-sm px-3 py-1.5">‹ Trước</button>
            <h2 className="text-base font-medium text-neutral-800 dark:text-neutral-700">{monthNames[viewMonth]} {viewYear}</h2>
            <button onClick={nextMonth} className="btn btn-secondary text-sm px-3 py-1.5">Sau ›</button>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {weekdayLabels.map((d) => (
              <div key={d} className="text-center text-xs font-medium text-neutral-400 dark:text-neutral-300 py-1">{d}</div>
            ))}
          </div>

          {loading ? (
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: 35 }).map((_, i) => (
                <div key={i} className="h-12 bg-neutral-100 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((day, idx) => {
                if (!day) return <div key={idx} />;
                const dateStr = toISODate(day);
                const daySlots = schedules.filter((s) => s.workDate === dateStr);
                const sessionsPresent = (["morning","afternoon","evening"] as const).filter(
                  (sess) => daySlots.some((s) => getSessionOfSlot(s.startTime) === sess)
                );
                const hasRejected = daySlots.some((s) => s.confirmStatus === 3);
                const isSelected = selectedDate && toISODate(selectedDate) === dateStr;
                const todayMark = isToday(dateStr);
                return (
                  <button
                    key={idx}
                    onClick={() => setSelectedDate(day)}
                    className={[
                      "relative flex flex-col items-center justify-center h-12 rounded-xl text-sm border transition-colors duration-150",
                      isSelected
                        ? "bg-dental-600 text-white font-medium border-dental-600 shadow-sm"
                        : todayMark
                        ? "bg-dental-50 text-dental-700 font-medium border-dental-200 hover:bg-dental-100 dark:bg-dental-900/40 dark:text-dental-300 dark:border-dental-800 dark:hover:bg-dental-900/60"
                        : "bg-surface-raised text-neutral-700 border-transparent hover:bg-dental-50 hover:border-dental-100 dark:text-neutral-600 dark:hover:bg-neutral-100 dark:border-neutral-100",
                    ].join(" ")}
                  >
                    <span>{day.getDate()}</span>
                    {sessionsPresent.length > 0 && (
                      <span className="absolute bottom-1 flex gap-0.5">
                        {sessionsPresent.map((sess) => (
                          <span
                            key={sess}
                            title={SESSION_LABEL_SHORT[sess]}
                            className={`w-1.5 h-1.5 rounded-full ${isSelected ? "bg-white/90" : SESSION_COLOR[sess]}`}
                          />
                        ))}
                      </span>
                    )}
                    {hasRejected && !isSelected && (
                      <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-red-400" />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Chú thích màu buổi */}
          <div className="flex flex-wrap gap-4 pt-1 border-t border-neutral-100 dark:border-neutral-100">
            {(["morning","afternoon","evening"] as const).map((sess) => (
              <div key={sess} className="flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                <span className={`w-2 h-2 rounded-full ${SESSION_COLOR[sess]} inline-block`} />
                {SESSION_LABEL_SHORT[sess]}
              </div>
            ))}
            <div className="flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
              <span className="w-2 h-2 rounded-full bg-red-400 inline-block" />
              Có slot bị từ chối
            </div>
          </div>
        </div>

        {/* Panel danh sách slot ngày được chọn */}
        <div className="lg:col-span-1">
          <DaySlotPanel
            selectedDate={selectedDate}
            slots={schedules}
            onCreateClick={() => setBatchModalOpen(true)}
            onEditClick={(slot) => setEditTarget(slot)}
            onDelete={handleDeleted}
            onLock={handleLocked}
            onReregisterClick={() => setBatchModalOpen(true)}
          />
        </div>
      </div>

      <BatchSlotModal
        open={batchModalOpen}
        services={services}
        rooms={rooms}
        doctorDepartmentName={doctorDepartmentName}
        preselectedDate={selectedDate}
        existingSchedules={schedules}
        onClose={() => setBatchModalOpen(false)}
        onSaved={handleBatchSaved}
      />

      <EditSlotModal
        open={editTarget !== null}
        target={editTarget}
        services={services}
        rooms={rooms}
        onClose={() => setEditTarget(null)}
        onSaved={fetchSchedules}
      />
    </div>
  );
}
