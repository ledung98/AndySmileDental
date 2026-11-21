// Trang danh sách bệnh nhân của bác sĩ: lọc theo ngày/trạng thái/keyword, đồng bộ SSE.
import { useState, useEffect, useCallback, useRef } from "react";
import { toast } from "sonner";
import { RefreshCw, Loader2 } from "lucide-react";
import { getDoctorTaskList } from "../../../api/doctorBookingApi";
import {
  clearDoctorAvailabilitySignal,
  getDoctorAvailabilitySignal,
  getDoctorQueue,
  updateDoctorAvailabilitySignal,
} from "../../../api/queueApi";
import type { BookingTaskResponse } from "../../../api/doctorBookingApi";
import type { DoctorAvailabilitySignal, QueueListResponse } from "../../../types/queue";
import { getCommandErrorMessage, getErrorMessage } from "../../../utils/errorUtils";
import SectionLoadError from "../../../components/ui/SectionLoadError";
import Pagination from "../../../components/ui/Pagination";
import { todayIso, fmtDate } from "./bookingsUtils";
import BookingsFilterBar from "./BookingsFilterBar";
import BookingsTable from "./BookingsTable";
import DoctorQueueFocus from "./DoctorQueueFocus";
import DoctorCompletedToday from "./DoctorCompletedToday";
import { useNavigate } from "react-router-dom";
import { useSseStream } from "../../../hooks/useSseStream";

export default function BookingsPage() {
  const navigate = useNavigate();
  const [date, setDate] = useState<string>(todayIso());
  const [statusFilter, setStatusFilter] = useState<number | "">("");
  const [keyword, setKeyword] = useState<string>("");
  const [keywordInput, setKeywordInput] = useState<string>("");

  const [tasks, setTasks] = useState<BookingTaskResponse[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [tasksError, setTasksError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [queue, setQueue] = useState<QueueListResponse | null>(null);
  const [queueLoading, setQueueLoading] = useState(true);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [availabilitySignal, setAvailabilitySignal] = useState<DoctorAvailabilitySignal | null>(null);
  const [signalLoading, setSignalLoading] = useState(true);
  const [signalError, setSignalError] = useState<string | null>(null);
  const [availableSlots, setAvailableSlots] = useState(1);
  const [signalSubmitting, setSignalSubmitting] = useState(false);

  const tasksRequestVersion = useRef(0);
  const queueRequestVersion = useRef(0);
  const signalRequestVersion = useRef(0);

  // Tải danh sách tác vụ, silent=true dùng khi SSE báo thay đổi và không hiện lại skeleton.
  const fetchTasks = useCallback(
    async (silent = false) => {
      const version = ++tasksRequestVersion.current;
      if (!silent) setLoading(true);
      else setRefreshing(true);
      try {
        const res = await getDoctorTaskList({ date, status: statusFilter, keyword, page, size: pageSize });
        if (version !== tasksRequestVersion.current) return;
        const d = res.data.data;
        setTasks(d.content);
        setTotalElements(d.totalElements);
        setTotalPages(d.totalPages);
        setTasksError(null);
      } catch (err) {
        if (version === tasksRequestVersion.current) setTasksError(getErrorMessage(err, "Không thể tải danh sách bệnh nhân"));
      } finally {
        if (version === tasksRequestVersion.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [date, statusFilter, keyword, page, pageSize],
  );

  // Tải hàng chờ read-only để lấy vị trí động và bệnh nhân tiếp theo từ Backend.
  const fetchQueue = useCallback(async (silent = false) => {
    const version = ++queueRequestVersion.current;
    if (!silent) setQueueLoading(true);
    try {
      const response = await getDoctorQueue(date);
      if (version !== queueRequestVersion.current) return;
      setQueue(response.data.data);
      setQueueError(null);
    } catch (err) {
      if (version === queueRequestVersion.current) setQueueError(getErrorMessage(err, "Không thể tải hàng chờ bác sĩ"));
    } finally {
      if (version === queueRequestVersion.current) setQueueLoading(false);
    }
  }, [date]);

  // Tải tín hiệu tiếp nhận tạm, chuẩn hóa response thiếu data thành null.
  const fetchAvailabilitySignal = useCallback(async (silent = false) => {
    const version = ++signalRequestVersion.current;
    if (!silent) setSignalLoading(true);
    try {
      const response = await getDoctorAvailabilitySignal();
      if (version !== signalRequestVersion.current) return;
      const signal = response.data.data ?? null;
      setAvailabilitySignal(signal);
      setAvailableSlots(signal?.availableSlots ?? 1);
      setSignalError(null);
    } catch (err) {
      if (version === signalRequestVersion.current) setSignalError(getErrorMessage(err, "Không thể tải tín hiệu tiếp nhận"));
    } finally {
      if (version === signalRequestVersion.current) setSignalLoading(false);
    }
  }, []);

  // Booking và tín hiệu sẵn sàng chỉ yêu cầu đọc lại API của bác sĩ nhận sự kiện.
  useSseStream({
    onEvent: (event) => {
      if (event.type === "AVAILABILITY_SIGNAL_CHANGED") {
        void fetchAvailabilitySignal(true);
        return;
      }
      if (event.type === "BOOKING_CREATED") {
        void fetchTasks(true);
        if (event.newStatus === "CHECKED_IN") void fetchQueue(true);
        return;
      }
      if (event.type === "BOOKING_CHECKED_IN" || event.type === "BOOKING_CANCELLED"
        || event.type === "PATIENT_CALLED" || event.type === "ARRIVALS_CHANGED") {
        void fetchTasks(true);
        void fetchQueue(true);
      }
    },
    onFirstOpen: () => { void fetchTasks(true); void fetchQueue(true); void fetchAvailabilitySignal(true); },
    onReconnect: () => { void fetchTasks(true); void fetchQueue(true); void fetchAvailabilitySignal(true); },
  });

  useEffect(() => {
    let mounted = true;
    Promise.resolve().then(() => {
      if (mounted) {
        fetchTasks(false);
        fetchQueue(false);
        fetchAvailabilitySignal(false);
      }
    });
    return () => { mounted = false; tasksRequestVersion.current++; queueRequestVersion.current++; signalRequestVersion.current++; };
  }, [fetchAvailabilitySignal, fetchQueue, fetchTasks]);

  // Khi quay lại tab, đồng bộ dữ liệu có thể đã đổi lúc kết nối tạm ngắt.
  useEffect(() => {
    const refreshVisibleData = () => {
      if (document.visibilityState === "visible") {
        fetchTasks(true);
        fetchQueue(true);
        fetchAvailabilitySignal(true);
      }
    };
    document.addEventListener("visibilitychange", refreshVisibleData);
    return () => {
      document.removeEventListener("visibilitychange", refreshVisibleData);
    };
  }, [fetchAvailabilitySignal, fetchQueue, fetchTasks]);

  const handleSearch = () => { setTasks([]); setPage(0); setKeyword(keywordInput); };
  const handleDateChange = (val: string) => { setTasks([]); setQueue(null); setDate(val); setPage(0); };
  const handleStatusChange = (val: string) => { setTasks([]); setStatusFilter(val === "" ? "" : Number(val)); setPage(0); };
  const currentPatient = tasks.find((task) => task.bookingStatus === 3) ?? null;
  const waitingCount = queue?.entries.length ?? 0;
  const nextPatient = queue?.nextPatient ?? null;
  const isDefaultTodayView = date === todayIso() && statusFilter === "" && !keyword;
  const activeTasks = isDefaultTodayView
    ? tasks.filter((task) => [1, 2, 3].includes(task.bookingStatus))
    : tasks;
  const completedToday = isDefaultTodayView
    ? tasks.filter((task) => task.bookingStatus === 4
      || (task.bookingStatus === 7 && task.clinicalCompletedAt != null))
    : [];

  // Báo số chỗ tiếp nhận bằng giá trị tuyệt đối, không thay đổi Booking hoặc QueueEntry.
  const handleUpdateAvailabilitySignal = async () => {
    if (signalSubmitting) return;
    setSignalSubmitting(true);
    try {
      const response = await updateDoctorAvailabilitySignal(availableSlots);
      signalRequestVersion.current++;
      setAvailabilitySignal(response.data.data);
      toast.success(`Đã báo lễ tân có thể tiếp nhận thêm ${availableSlots} bệnh nhân.`);
    } catch (err) {
      toast.error(getCommandErrorMessage(err, "Không thể cập nhật tín hiệu tiếp nhận"));
      await fetchAvailabilitySignal(true);
    } finally {
      setSignalSubmitting(false);
    }
  };

  // Thu hồi tín hiệu tiếp nhận hiện tại và giữ nguyên toàn bộ hàng đợi.
  const handleClearAvailabilitySignal = async () => {
    if (signalSubmitting) return;
    setSignalSubmitting(true);
    try {
      await clearDoctorAvailabilitySignal();
      signalRequestVersion.current++;
      setAvailabilitySignal(null);
      setAvailableSlots(1);
      toast.success("Đã thu hồi tín hiệu tiếp nhận.");
    } catch (err) {
      toast.error(getCommandErrorMessage(err, "Không thể thu hồi tín hiệu tiếp nhận"));
      await fetchAvailabilitySignal(true);
    } finally {
      setSignalSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="page-title">Danh sách bệnh nhân</h1>
          <p className="page-subtitle">{fmtDate(date)} · {totalElements} bệnh nhân</p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-neutral-400">
          {refreshing ? <Loader2 size={12} className="animate-spin text-dental-500" /> : <RefreshCw size={12} />}
          Tự động cập nhật khi có thay đổi
        </div>
      </div>

      {isDefaultTodayView && (
        <DoctorQueueFocus
          current={currentPatient}
          currentLoading={loading}
          currentError={tasksError}
          onCurrentRetry={() => fetchTasks(false)}
          next={nextPatient}
          waitingCount={waitingCount}
          queueLoading={queueLoading}
          queueError={queueError}
          onQueueRetry={() => fetchQueue(false)}
          availabilitySignal={availabilitySignal}
          signalLoading={signalLoading}
          signalError={signalError}
          onSignalRetry={() => fetchAvailabilitySignal(false)}
          availableSlots={availableSlots}
          signalSubmitting={signalSubmitting}
          onAvailableSlotsChange={setAvailableSlots}
          onUpdateAvailabilitySignal={handleUpdateAvailabilitySignal}
          onClearAvailabilitySignal={handleClearAvailabilitySignal}
          onOpen={(bookingId) => navigate(`/doctor/bookings/${bookingId}`)}
        />
      )}

      {/* Filter */}
      <BookingsFilterBar
        date={date}
        statusFilter={statusFilter}
        keywordInput={keywordInput}
        onDateChange={handleDateChange}
        onStatusChange={handleStatusChange}
        onKeywordInputChange={setKeywordInput}
        onSearch={handleSearch}
      />

      {/* Danh sách tải độc lập với hàng chờ và tín hiệu tiếp nhận. */}
      {tasksError && <SectionLoadError message={tasksError} loading={loading} onRetry={() => fetchTasks(false)} hasStaleData={tasks.length > 0} />}
      {(!tasksError || tasks.length > 0 || loading) && <BookingsTable tasks={activeTasks} loading={loading && tasks.length === 0} />}

      {isDefaultTodayView && !tasksError && !loading && <DoctorCompletedToday tasks={completedToday} />}

      {/* Pagination */}
      {(!tasksError || tasks.length > 0) && <Pagination
        page={page}
        totalPages={totalPages}
        totalElements={totalElements}
        itemLabel="bệnh nhân"
        onPageChange={(nextPage) => { setTasks([]); setPage(nextPage); }}
        pageSize={pageSize}
        onPageSizeChange={(s) => { setTasks([]); setPageSize(s); setPage(0); }}
      />}
    </div>
  );
}
