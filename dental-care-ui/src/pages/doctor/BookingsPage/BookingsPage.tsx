// Trang danh sách bệnh nhân của bác sĩ: filter theo ngày/trạng thái/keyword, polling 30 giây
import { useState, useEffect, useCallback, useRef } from "react";
import { toast } from "sonner";
import { RefreshCw, Loader2 } from "lucide-react";
import { getDoctorTaskList } from "../../../api/doctorBookingApi";
import type { BookingTaskResponse } from "../../../api/doctorBookingApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import Pagination from "../../../components/ui/Pagination";
import { todayIso, fmtDate, POLLING_INTERVAL_MS } from "./bookingsUtils";
import BookingsFilterBar from "./BookingsFilterBar";
import BookingsTable from "./BookingsTable";

export default function BookingsPage() {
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
  const [refreshing, setRefreshing] = useState(false);
  // isPristine: true khi chưa có data nào hoặc vừa đổi filter — dùng để quyết định hiện skeleton
  const [isPristine, setIsPristine] = useState(true);

  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Fetch danh sách task — silent=true dùng cho polling, không hiện lại skeleton
  const fetchTasks = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      try {
        const res = await getDoctorTaskList({ date, status: statusFilter, keyword, page, size: pageSize });
        const d = res.data.data;
        setTasks(d.content);
        setTotalElements(d.totalElements);
        setTotalPages(d.totalPages);
        setIsPristine(false);
      } catch (err) {
        if (!silent) toast.error(getErrorMessage(err, "Không thể tải danh sách bệnh nhân"));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [date, statusFilter, keyword, page, pageSize],
  );

  useEffect(() => {
    let mounted = true;
    Promise.resolve().then(() => { if (mounted) fetchTasks(false); });
    return () => { mounted = false; };
  }, [fetchTasks]);

  // Polling 30 giây — silent refresh, không reset skeleton
  useEffect(() => {
    pollingRef.current = setInterval(() => fetchTasks(true), POLLING_INTERVAL_MS);
    return () => { if (pollingRef.current) clearInterval(pollingRef.current); };
  }, [fetchTasks]);

  const handleSearch = () => { setIsPristine(true); setPage(0); setKeyword(keywordInput); };
  const handleDateChange = (val: string) => { setIsPristine(true); setDate(val); setPage(0); };
  const handleStatusChange = (val: string) => { setIsPristine(true); setStatusFilter(val === "" ? "" : Number(val)); setPage(0); };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="page-title">Danh sách bệnh nhân</h1>
          <p className="page-subtitle">{fmtDate(date)} — {totalElements} bệnh nhân</p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-neutral-400">
          {refreshing ? <Loader2 size={12} className="animate-spin text-dental-500" /> : <RefreshCw size={12} />}
          Tự động cập nhật 30 giây
        </div>
      </div>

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

      {/* Bảng — chỉ hiện skeleton khi isPristine (filter vừa đổi hoặc load lần đầu) */}
      <BookingsTable tasks={tasks} loading={isPristine && loading} />

      {/* Pagination */}
      <Pagination
        page={page}
        totalPages={totalPages}
        totalElements={totalElements}
        itemLabel="bệnh nhân"
        onPageChange={setPage}
        pageSize={pageSize}
        onPageSizeChange={(s) => { setPageSize(s); setPage(0); }}
      />
    </div>
  );
}
