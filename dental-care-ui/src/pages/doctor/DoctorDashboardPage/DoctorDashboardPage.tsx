// Trang tổng quan công việc của bác sĩ: thống kê nhanh, danh sách bệnh nhân hôm nay, lịch làm việc
// Polling 30 giây tự động cập nhật danh sách task mà không reload trang
import { useState, useEffect, useCallback, useRef } from "react";
import { toast } from "sonner";
import { Loader2, RefreshCw } from "lucide-react";
import { getDoctorTaskList } from "../../../api/doctorBookingApi";
import type { BookingTaskResponse } from "../../../api/doctorBookingApi";
import { getMyScheduleByMonth } from "../../../api/doctorApi";
import type { DoctorScheduleResponse } from "../../../types/doctor";
import { getErrorMessage } from "../../../utils/errorUtils";
import { todayIso, POLLING_INTERVAL_MS } from "./dashboardUtils";
import DashboardStatCards from "./DashboardStatCards";
import DashboardTaskTable from "./DashboardTaskTable";
import DashboardSchedulePanel from "./DashboardSchedulePanel";

export default function DoctorDashboardPage() {
  const today = todayIso();

  const [tasks, setTasks] = useState<BookingTaskResponse[]>([]);
  const [todaySlots, setTodaySlots] = useState<DoctorScheduleResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Tải danh sách bệnh nhân hôm nay — silent=true dùng cho polling, không hiện lại skeleton
  const fetchTasks = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      try {
        const res = await getDoctorTaskList({ date: today, page: 0, size: 50 });
        setTasks(res.data.data.content);
      } catch (err) {
        if (!silent)
          toast.error(getErrorMessage(err, "Không tải được danh sách bệnh nhân hôm nay."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [today]
  );

  // Tải slot lịch làm việc tháng hiện tại, lọc ra slot của hôm nay
  const fetchTodaySchedule = useCallback(async () => {
    try {
      const now = new Date();
      const res = await getMyScheduleByMonth(now.getFullYear(), now.getMonth() + 1);
      setTodaySlots((res.data.data ?? []).filter((s) => s.workDate === today));
    } catch {
      // Không chặn toàn trang nếu lịch lỗi — task list quan trọng hơn
    }
  }, [today]);

  useEffect(() => {
    fetchTasks(false);
    fetchTodaySchedule();
  }, [fetchTasks, fetchTodaySchedule]);

  // Polling 30 giây cho task list theo đúng rule FE
  useEffect(() => {
    pollingRef.current = setInterval(() => fetchTasks(true), POLLING_INTERVAL_MS);
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [fetchTasks]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-medium text-neutral-800">Tổng quan công việc</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Hôm nay — {tasks.length} bệnh nhân trong lịch
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-neutral-400">
          {refreshing ? (
            <Loader2 size={12} className="animate-spin text-dental-500" />
          ) : (
            <RefreshCw size={12} />
          )}
          Tự động cập nhật 30 giây
        </div>
      </div>

      {/* 4 thẻ thống kê nhanh */}
      <DashboardStatCards tasks={tasks} />

      {/* Bảng task + panel lịch */}
      <div className="grid gap-3" style={{ gridTemplateColumns: "1fr 280px" }}>
        <DashboardTaskTable tasks={tasks} loading={loading} />
        <DashboardSchedulePanel todaySlots={todaySlots} />
      </div>
    </div>
  );
}
