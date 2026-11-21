import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { RefreshCw, Search } from "lucide-react";
import { checkIn, getTodayBookings } from "../../../api/receptionistApi";
import type { BookingTaskResponse } from "../../../api/doctorBookingApi";
import FilterBar, { FilterDate, FilterSearch, FilterSelect } from "../../../components/ui/FilterBar";
import Pagination from "../../../components/ui/Pagination";
import { getCommandErrorMessage, getErrorMessage } from "../../../utils/errorUtils";
import { createIdempotencyKey } from "../../../utils/idempotency";
import EmergencyRescheduleModal from "../EmergencyRescheduleModal";
import TransferDoctorModal from "../TransferDoctorModal";
import CheckInArrivalsTable from "./CheckInArrivalsTable";
import SectionLoadError from "../../../components/ui/SectionLoadError";
import { todayIso } from "./checkInPageUtils";
import { useSseStream } from "../../../hooks/useSseStream";

const PAGE_SIZE = 20;
const STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: 1, label: "Chưa xác nhận đến" },
  { value: 2, label: "Đang chờ bác sĩ" },
  { value: 3, label: "Đang khám" },
];

// Tìm đúng ca đã đặt lịch và thực hiện check-in trong một khu vực riêng.
export default function CheckInArrivalsView() {
  const [searchParams] = useSearchParams();
  const highlightedBookingId = searchParams.get("bookingId");
  const [date, setDate] = useState(todayIso);
  const [statusFilter, setStatusFilter] = useState<number | "">(1);
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);
  const [bookings, setBookings] = useState<BookingTaskResponse[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [initialLoad, setInitialLoad] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submittingBookingId, setSubmittingBookingId] = useState<string | null>(null);
  const [transferTarget, setTransferTarget] = useState<BookingTaskResponse | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<BookingTaskResponse | null>(null);
  const checkInKeys = useRef(new Map<string, string>());
  const bookingsRequestVersion = useRef(0);

  // Tải lịch hẹn theo bộ lọc hiện tại; request cũ không được ghi đè kết quả sau event.
  const fetchBookings = useCallback(async (silent = false) => {
    const version = ++bookingsRequestVersion.current;
    if (!silent) setLoading(true);
    try {
      const response = await getTodayBookings({ date, keyword, status: statusFilter, page, size: PAGE_SIZE });
      if (version !== bookingsRequestVersion.current) return;
      const result = response.data.data;
      setBookings(result.content);
      setTotalPages(result.totalPages);
      setTotalElements(result.totalElements);
      setError(null);
    } catch (fetchError) {
      if (version === bookingsRequestVersion.current) setError(getErrorMessage(fetchError, "Không thể tải danh sách lịch hẹn"));
    } finally {
      if (version === bookingsRequestVersion.current) {
        setInitialLoad(false);
        setLoading(false);
      }
    }
  }, [date, keyword, statusFilter, page]);

  // Danh sách nhận tín hiệu sau commit và luôn đọc lại API sau mở stream hoặc reconnect.
  useSseStream({
    onEvent: (event) => { if (event.type === "ARRIVALS_CHANGED") void fetchBookings(true); },
    onFirstOpen: () => { void fetchBookings(true); },
    onReconnect: () => { void fetchBookings(true); },
  });

  useEffect(() => {
    fetchBookings();
    return () => { bookingsRequestVersion.current++; };
  }, [fetchBookings]);

  // Giữ polling dự phòng đến khi kiểm thử đủ các nguồn thay đổi của lịch đến khám.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void fetchBookings(true);
    };
    const intervalId = window.setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [fetchBookings]);

  // Gửi lệnh check-in bằng một khóa idempotency cố định cho lần thử lại cùng ca.
  const handleCheckIn = async (bookingId: string) => {
    if (submittingBookingId) return;
    const key = checkInKeys.current.get(bookingId) ?? createIdempotencyKey();
    checkInKeys.current.set(bookingId, key);
    setSubmittingBookingId(bookingId);
    try {
      await checkIn(bookingId, key);
      checkInKeys.current.delete(bookingId);
      toast.success("Đã xác nhận bệnh nhân đến khám và vào hàng chờ.");
      setBookings((current) => current.map((booking) =>
        booking.bookingId === bookingId ? { ...booking, bookingStatus: 2 } : booking));
      await fetchBookings();
    } catch (commandError) {
      toast.error(getCommandErrorMessage(commandError, "Không thể xác nhận bệnh nhân đến khám, vui lòng thử lại"));
      await fetchBookings();
    } finally {
      setSubmittingBookingId(null);
    }
  };

  const handleSearch = () => {
    setBookings([]);
    setPage(0);
    setKeyword(keywordInput.trim());
  };

  const handleDateChange = (value: string) => {
    setBookings([]);
    setDate(value);
    setPage(0);
    setInitialLoad(true);
  };

  const handleStatusChange = (value: string) => {
    setBookings([]);
    setStatusFilter(value === "" ? "" : Number(value));
    setPage(0);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-medium text-neutral-900">Xác nhận bệnh nhân có lịch hẹn đã đến</h2>
          <p className="mt-1 text-sm text-neutral-500">Tìm theo tên hoặc mã ca khám, đối chiếu thông tin rồi xác nhận.</p>
        </div>
        <button type="button" className="btn btn-secondary" disabled={loading} onClick={() => { void fetchBookings(); }}>
          <RefreshCw size={16} /> Làm mới
        </button>
      </div>

      <FilterBar>
        <FilterSearch
          value={keywordInput}
          onChange={setKeywordInput}
          onSearch={handleSearch}
          placeholder="Tên bệnh nhân hoặc mã ca khám..."
        />
        <FilterDate value={date} onChange={handleDateChange} />
        <FilterSelect value={statusFilter} onChange={handleStatusChange} options={STATUS_OPTIONS} />
      </FilterBar>

      <p className="flex items-center gap-2 text-sm text-neutral-500">
        <Search size={15} /> {loading && initialLoad ? "Đang tải lịch hẹn..." : error ? "Chưa tải được lịch hẹn" : `${totalElements} lịch hẹn phù hợp`}
      </p>

      {error && <SectionLoadError message={error} loading={loading} onRetry={fetchBookings} />}
      {(!error || loading) && <CheckInArrivalsTable
        bookings={bookings}
        loading={loading}
        initialLoad={initialLoad}
        submittingBookingId={submittingBookingId}
        highlightedBookingId={highlightedBookingId}
        onCheckIn={handleCheckIn}
        onTransfer={setTransferTarget}
        onReschedule={setRescheduleTarget}
      />}
      {!error && <Pagination page={page} totalPages={totalPages} totalElements={totalElements} itemLabel="lịch hẹn" pageSize={PAGE_SIZE} onPageChange={(nextPage) => { setBookings([]); setInitialLoad(true); setPage(nextPage); }} />}

      {rescheduleTarget && (
        <EmergencyRescheduleModal
          bookingId={rescheduleTarget.bookingId}
          patientName={rescheduleTarget.patientName}
          currentStartTime={rescheduleTarget.startTime}
          currentEndTime={rescheduleTarget.endTime}
          onClose={() => setRescheduleTarget(null)}
          onSuccess={async () => { setRescheduleTarget(null); await fetchBookings(); }}
        />
      )}
      {transferTarget && (
        <TransferDoctorModal
          bookingId={transferTarget.bookingId}
          patientName={transferTarget.patientName}
          currentDoctorName={transferTarget.doctorName ?? null}
          workDate={transferTarget.scheduledDate}
          onClose={() => setTransferTarget(null)}
          onSuccess={async () => { setTransferTarget(null); await fetchBookings(); }}
        />
      )}
    </div>
  );
}
