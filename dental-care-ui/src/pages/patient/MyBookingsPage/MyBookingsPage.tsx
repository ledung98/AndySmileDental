import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { CalendarX2, Search } from "lucide-react";
import { getMyBookings } from "../../../api/bookingPublicApi";
import type { BookingResult } from "../../../api/bookingPublicApi";
import { patientCancelBooking, rescheduleBooking } from "../../../api/bookingApi";
import { getCommandErrorMessage, getErrorMessage } from "../../../utils/errorUtils";
import SectionLoadError from "../../../components/ui/SectionLoadError";
import Pagination from "../../../components/ui/Pagination";
import BookingCard from "./BookingCard";
import CancelModal from "./CancelModal";
import RescheduleModal from "./RescheduleModal";
import useAutoLoad, { runAfterEffect } from "../../../hooks/useAutoLoad";

const POLL_INTERVAL_MS = 30_000;

// BE nhận status là 1 giá trị, không hỗ trợ multi-status filter; lấy theo từng trang rồi lọc FE.
const FETCH_SIZE = 50;

// Giữ DONE trên trang để bệnh nhân thấy bước hoàn thành sau khi thu tiền hoặc kết thúc ca không thu.
// 8 = lịch tái khám hệ thống tạo nhưng chưa có giờ, bệnh nhân phải chọn giờ tại đây.
const VISIBLE_STATUSES = [0, 1, 2, 3, 4, 7, 8];

const PAGE_SIZE_DISPLAY = 10;

// Tab lọc trạng thái — hiển thị tiếng Việt cho bệnh nhân, value là mảng ordinal tương ứng
// Mặc định "Sắp tới": mọi lịch chưa hoàn thành, ngày gần nhất lên trước (lịch đã xong nằm ở tab "Hoàn thành")
const STATUS_TABS: { label: string; statuses: number[] | "all" }[] = [
  { label: "Sắp tới",           statuses: [0, 1, 2, 3, 7, 8] },
  { label: "Chờ chọn giờ",      statuses: [8] },
  { label: "Chờ xác nhận",      statuses: [0] },
  { label: "Đã xác nhận",       statuses: [1] },
  { label: "Đã đến phòng khám", statuses: [2] },
  { label: "Đang được xử lý",   statuses: [3] },
  { label: "Chờ thanh toán",    statuses: [7] },
  { label: "Hoàn thành",        statuses: [4] },
  { label: "Tất cả",            statuses: "all" },
];

// Thời điểm khám để sắp xếp; lịch chưa có giờ (chờ chọn giờ) dùng ngày gợi ý
const bookingMoment = (b: BookingResult) =>
  `${b.workDate ?? b.suggestedDate ?? "9999-12-31"}T${b.startTime ?? "00:00:00"}`;

function CardSkeleton() {
  return (
    <div className="card p-5 animate-pulse border border-neutral-100">
      <div className="flex items-center justify-between gap-4 mb-4">
        <div className="h-4 w-28 bg-neutral-100 rounded-lg" />
        <div className="h-6 w-20 bg-neutral-100 rounded-xl" />
      </div>
      <div className="h-16 w-full bg-neutral-100 rounded-xl mb-3" />
      <div className="h-4 w-1/2 bg-neutral-100 rounded-lg mb-5" />
      <div className="border-t border-neutral-100 pt-4">
        <div className="h-8 w-full bg-neutral-100 rounded-xl" />
      </div>
      <div className="flex justify-end gap-2 mt-4 pt-4 border-t border-neutral-100">
        <div className="h-8 w-24 bg-neutral-100 rounded-xl" />
        <div className="h-8 w-28 bg-neutral-100 rounded-xl" />
      </div>
    </div>
  );
}

export default function MyBookingsPage() {
  const navigate = useNavigate();

  // allBookings chứa lịch còn theo dõi và lịch DONE gần đây để lọc, phân trang FE.
  const [allBookings, setAllBookings]           = useState<BookingResult[]>([]);
  const [page, setPage]                         = useState(0);
  const [loading, setLoading]                   = useState(true);
  const [loadError, setLoadError]               = useState<string | null>(null);
  const [lastUpdated, setLastUpdated]           = useState<Date | null>(null);

  // Filter state trên danh sách booking đã tải
  const [search, setSearch]                     = useState("");
  const [activeTab, setActiveTab]               = useState<number>(0); // index vào STATUS_TABS

  const [cancelTarget, setCancelTarget]         = useState<BookingResult | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<BookingResult | null>(null);
  const [submitting, setSubmitting]             = useState(false);

  // Lọc client-side: theo tab trạng thái và từ khoá tìm kiếm
  const filtered = useMemo(() => {
    const tab = STATUS_TABS[activeTab];
    let result = allBookings;

    if (tab.statuses !== "all") {
      result = result.filter(b => (tab.statuses as number[]).includes(b.bookingStatus));
    }

    const q = search.trim().toLowerCase();
    if (q) {
      result = result.filter(
        b =>
          b.bookingCode?.toLowerCase().includes(q) ||
          b.doctorName?.toLowerCase().includes(q) ||
          b.serviceName?.toLowerCase().includes(q),
      );
    }

    return result;
  }, [allBookings, activeTab, search]);

  // Tính toán phân trang FE từ danh sách đã lọc
  const totalElements = filtered.length;
  const totalPages    = Math.ceil(totalElements / PAGE_SIZE_DISPLAY);
  const bookings      = filtered.slice(page * PAGE_SIZE_DISPLAY, (page + 1) * PAGE_SIZE_DISPLAY);

  // silent=true: cập nhật dữ liệu ngầm (polling), không hiện loading state để tránh nháy trang
  const fetchBookings = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const first = (await getMyBookings({ page: 0, size: FETCH_SIZE })).data.data;
      const all = [...first.content];
      for (let nextPage = 1; nextPage < first.totalPages; nextPage += 1) {
        const next = (await getMyBookings({ page: nextPage, size: FETCH_SIZE })).data.data;
        all.push(...next.content);
      }
      // Lịch chờ chọn giờ lên đầu (việc cần làm), rồi lịch chưa xong theo ngày gần nhất, lịch đã xong mới nhất trước
      const rank = (b: BookingResult) => (b.bookingStatus === 8 ? 0 : b.bookingStatus === 4 ? 2 : 1);
      const visible = all
        .filter(b => VISIBLE_STATUSES.includes(b.bookingStatus))
        .sort((a, b) => {
          if (rank(a) !== rank(b)) return rank(a) - rank(b);
          const cmp = bookingMoment(a).localeCompare(bookingMoment(b));
          return rank(a) === 2 ? -cmp : cmp;
        });
      setAllBookings(visible);
      setLoadError(null);
      // Ghi nhận thời điểm cập nhật gần nhất để hiện live dot
      setLastUpdated(new Date());
    } catch (err) {
      setLoadError(getErrorMessage(err, "Không thể tải danh sách lịch hẹn"));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useAutoLoad(fetchBookings);

  // Polling 30 giây: cập nhật badge trạng thái tự động không cần reload trang
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    pollRef.current = setInterval(() => fetchBookings(true), POLL_INTERVAL_MS);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [fetchBookings]);

  // Đi từ thông báo "Cần chọn giờ tái khám" (?pick=bookingId): mở thẳng modal chọn giờ của lịch đó
  const [searchParams, setSearchParams] = useSearchParams();
  const pickId = searchParams.get("pick");
  useEffect(() => {
    if (!pickId || loading) return;
    return runAfterEffect(() => {
      const target = allBookings.find(b => b.bookingId === pickId);
      setSearchParams({}, { replace: true });
      if (target && [0, 1, 8].includes(target.bookingStatus) && target.suggestedDate) {
        setRescheduleTarget(target);
      } else if (!target) {
        toast.info("Lịch tái khám này đã được xử lý hoặc không còn trong danh sách");
      }
    });
  }, [pickId, loading, allBookings, setSearchParams]);

  // Đổi bộ lọc thì về trang 0; gọi trong handler thay cho effect theo dõi search và activeTab
  const changeSearch = (value: string) => { setSearch(value); setPage(0); };
  const changeTab = (idx: number) => { setActiveTab(idx); setPage(0); };
  const resetFilters = () => { setSearch(""); setActiveTab(0); setPage(0); };

  async function handleConfirmCancel(reason: string) {
    if (!cancelTarget) return;
    const current = allBookings.find(b => b.bookingId === cancelTarget.bookingId);
    if (!current || ![0, 1, 8].includes(current.bookingStatus)) {
      setCancelTarget(null);
      toast.warning("Trạng thái lịch hẹn đã thay đổi. Vui lòng xem thông tin mới nhất.");
      return;
    }
    setSubmitting(true);
    try {
      await patientCancelBooking(cancelTarget.bookingId, { cancelReason: reason });
      toast.success(current.bookingStatus === 8 ? "Đã bỏ buổi tái khám" : "Đã hủy lịch hẹn thành công");
      setCancelTarget(null);
      fetchBookings();
    } catch (err) {
      toast.error(getCommandErrorMessage(err, "Hủy lịch không thành công, vui lòng thử lại"));
      await fetchBookings(true);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmReschedule(newScheduleId: string) {
    if (!rescheduleTarget) return;
    const current = allBookings.find(b => b.bookingId === rescheduleTarget.bookingId);
    if (!current || ![0, 1, 8].includes(current.bookingStatus)) {
      setRescheduleTarget(null);
      toast.warning("Trạng thái lịch hẹn đã thay đổi. Vui lòng xem thông tin mới nhất.");
      return;
    }
    setSubmitting(true);
    try {
      const isFirstPick = !rescheduleTarget.doctorScheduleId;
      await rescheduleBooking(rescheduleTarget.bookingId, { newDoctorScheduleId: newScheduleId });
      toast.success(isFirstPick ? "Đã chọn giờ tái khám" : "Dời lịch tái khám thành công");
      setRescheduleTarget(null);
      fetchBookings();
    } catch (err) {
      toast.error(getCommandErrorMessage(err, "Dời lịch không thành công, vui lòng thử lại"));
      await fetchBookings(true);
    } finally {
      setSubmitting(false);
    }
  }

  const hasFilter = search.trim() !== "" || activeTab !== 0;

  return (
    <>
      {cancelTarget && (
        <CancelModal
          bookingCode={cancelTarget.bookingCode}
          followUp={cancelTarget.bookingStatus === 8}
          submitting={submitting}
          onConfirm={handleConfirmCancel}
          onClose={() => setCancelTarget(null)}
        />
      )}
      {rescheduleTarget && (
        <RescheduleModal
          booking={rescheduleTarget}
          submitting={submitting}
          onConfirm={handleConfirmReschedule}
          onClose={() => setRescheduleTarget(null)}
        />
      )}

      <div className="p-4 md:p-6 space-y-4">
        {/* Header: tiêu đề + live polling badge */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="page-title">Lịch hẹn của tôi</h1>
            <p className="page-subtitle">
              {loading
                ? "Đang tải..."
                : loadError && allBookings.length === 0
                  ? "Chưa tải được lịch hẹn"
                : allBookings.length > 0
                  ? `${allBookings.length} lịch hẹn gần đây và đang theo dõi`
                  : "Chưa có lịch hẹn nào"}
            </p>
          </div>

          {/* Live dot: cho bệnh nhân thấy dữ liệu đang được làm mới tự động */}
          {lastUpdated && !loading && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-neutral-50 border border-neutral-100 shrink-0">
              <span className="relative flex h-2 w-2">
                <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-dental-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-dental-500" />
              </span>
              <span className="text-xs text-neutral-600 font-medium">
                Cập nhật lúc{" "}
                {lastUpdated.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
          )}
        </div>

        {loadError && <SectionLoadError message={loadError} loading={loading} onRetry={() => fetchBookings()} hasStaleData={allBookings.length > 0} />}

        {/* Filter bar: search + segmented status tabs */}
        {!loading && allBookings.length > 0 && (
          <div className="space-y-3">
            {/* Search input */}
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                className="form-input form-input-icon-left text-sm w-full"
                placeholder="Tìm theo mã lịch, bác sĩ hoặc dịch vụ..."
                value={search}
                onChange={e => changeSearch(e.target.value)}
              />
            </div>

            {/* Segmented tabs trạng thái */}
            <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-xl overflow-x-auto">
              {STATUS_TABS.map((tab, idx) => (
                <button
                  key={tab.label}
                  onClick={() => changeTab(idx)}
                  className={[
                    "flex-1 min-w-max text-xs font-medium px-3 py-1.5 rounded-lg transition-all whitespace-nowrap",
                    activeTab === idx
                      ? "bg-surface-raised text-neutral-900 shadow-sm"
                      : "text-neutral-500 hover:text-neutral-700",
                  ].join(" ")}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Nút khôi phục khi có filter active */}
            {hasFilter && (
              <div className="flex justify-end">
                <button
                  className="text-xs text-neutral-500 hover:text-dental-600 transition-colors"
                  onClick={resetFilters}
                >
                  Khôi phục bộ lọc
                </button>
              </div>
            )}
          </div>
        )}

        {/* Skeleton — dùng shape đồng bộ với card thật để tránh CLS */}
        {loading && allBookings.length === 0 && (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => <CardSkeleton key={i} />)}
          </div>
        )}

        {/* Empty state */}
        {!loading && !loadError && totalElements === 0 && (
          <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-12 text-center">
            <div className="p-4 rounded-2xl bg-dental-50 inline-flex mb-4">
              <CalendarX2 className="h-10 w-10 text-dental-500" />
            </div>
            <h3 className="text-sm font-medium text-neutral-900 mb-2">
              {hasFilter ? "Không có kết quả khớp bộ lọc" : "Chưa có lịch hẹn nào"}
            </h3>
            <p className="text-xs text-neutral-500 mb-6 max-w-xs mx-auto">
              {hasFilter
                ? "Thử thay đổi bộ lọc hoặc từ khoá tìm kiếm."
                : "Bạn có thể đặt lịch khám để bắt đầu theo dõi tiến trình tại đây."}
            </p>
            {!hasFilter && (
              <button
                className="btn btn-primary text-xs"
                onClick={() => navigate("/booking")}
              >
                Đặt lịch khám ngay
              </button>
            )}
            {hasFilter && (
              <button
                className="btn btn-secondary text-xs"
                onClick={resetFilters}
              >
                Khôi phục bộ lọc
              </button>
            )}
          </div>
        )}

        {bookings.length > 0 && (
          <div className="space-y-3">
            {bookings.map(b => (
              <BookingCard
                key={b.bookingId}
                booking={b}
                onCancel={setCancelTarget}
                onReschedule={setRescheduleTarget}
              />
            ))}
          </div>
        )}

        <Pagination
          page={page}
          totalPages={totalPages}
          totalElements={totalElements}
          itemLabel="lịch hẹn"
          onPageChange={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: "smooth" }); }}
        />
      </div>
    </>
  );
}
