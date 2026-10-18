// Trang admin quản lý lịch hẹn — Admin xem, lọc, huỷ và xử lý toàn bộ booking
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import {
  getAdminBookings,
  adminCancelBooking,
  markBookingPaid,
} from "../../../api/bookingApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import type { BookingItem } from "../../../types/booking";
import PageHeader from "../../../components/ui/PageHeader";
import PageSizeSelect from "../../../components/ui/PageSizeSelect";
import BookingFilterBar from "./BookingManagementPage/BookingFilterBar";
import BookingTable from "./BookingManagementPage/BookingTable";
import BookingDetailModal from "./BookingManagementPage/BookingDetailModal";
import BookingCancelModal from "./BookingManagementPage/BookingCancelModal";

export default function BookingManagementPage() {
  // State filter
  const [keyword, setKeyword] = useState("");
  const [searchType, setSearchType] = useState<"bookingCode" | "patientName">(
    "bookingCode",
  );
  const [statusFilter, setStatusFilter] = useState("");
  const [workDate, setWorkDate] = useState("");
  const [pageSize, setPageSize] = useState(20);
  const [currentPage, setCurrentPage] = useState(0);

  // State dữ liệu
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  // State modal
  const [detailBooking, setDetailBooking] = useState<BookingItem | null>(null);
  const [cancelBooking, setCancelBooking] = useState<BookingItem | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelTouched, setCancelTouched] = useState(false);
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [markingPaid, setMarkingPaid] = useState(false);

  // Gọi API lấy danh sách booking theo filter hiện tại
  const fetchBookings = useCallback(
    async (isMounted: boolean) => {
      try {
        const params: Record<string, string | number> = {
          page: currentPage,
          size: pageSize,
        };
        if (keyword.trim()) {
          if (searchType === "bookingCode") params.bookingCode = keyword.trim();
          else params.patientName = keyword.trim();
        }
        if (statusFilter !== "") params.status = Number(statusFilter);
        if (workDate) params.workDate = workDate;

        const res = await getAdminBookings(
          params as Parameters<typeof getAdminBookings>[0],
        );

        if (isMounted) {
          const page = res.data.data;
          setBookings(page.content);
          setTotalElements(page.totalElements);
          setTotalPages(page.totalPages);
          setIsInitialLoad(false);
        }
      } catch (err) {
        if (isMounted) {
          toast.error(getErrorMessage(err, "Không thể tải danh sách lịch hẹn"));
        }
      }
    },
    [currentPage, pageSize, keyword, searchType, statusFilter, workDate],
  );

  // Kích hoạt fetch an toàn, cleanup khi unmount
  useEffect(() => {
    let isMounted = true;
    const run = async () => {
      setLoading(true);
      try {
        await fetchBookings(isMounted);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    run();
    return () => {
      isMounted = false;
    };
  }, [fetchBookings]);

  // Reset về trang 0 mỗi khi đổi filter
  function handleFilterChange(fn: () => void) {
    fn();
    setCurrentPage(0);
  }

  // Xác nhận huỷ booking, gửi lý do lên API
  async function handleCancelConfirm() {
    if (!cancelBooking || !cancelReason.trim()) return;
    setCancelSubmitting(true);
    try {
      await adminCancelBooking(cancelBooking.bookingId, {
        cancelReason: cancelReason.trim(),
      });
      toast.success("Huỷ lịch hẹn thành công");
      setCancelBooking(null);
      setCancelReason("");
      setCancelTouched(false);
      fetchBookings(true);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể huỷ lịch hẹn"));
    } finally {
      setCancelSubmitting(false);
    }
  }

  // Đánh dấu PAID, cập nhật local để tránh refetch toàn trang
  async function handleMarkPaid(bookingId: string) {
    setMarkingPaid(true);
    try {
      await markBookingPaid(bookingId);
      toast.success("Đã đánh dấu thanh toán thành công");
      setBookings((prev) =>
        prev.map((b) =>
          b.bookingId === bookingId
            ? { ...b, paymentStatus: 1, paymentStatusLabel: "Đã thanh toán" }
            : b,
        ),
      );
      if (detailBooking?.bookingId === bookingId) {
        setDetailBooking((prev) =>
          prev
            ? { ...prev, paymentStatus: 1, paymentStatusLabel: "Đã thanh toán" }
            : prev,
        );
      }
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể đánh dấu thanh toán"));
    } finally {
      setMarkingPaid(false);
    }
  }

  // Xoá toàn bộ filter về mặc định
  function handleResetFilters() {
    setKeyword("");
    setStatusFilter("");
    setWorkDate("");
    setPageSize(20);
    setCurrentPage(0);
  }

  // Mở modal huỷ, reset state lý do và đóng modal chi tiết nếu đang mở
  function openCancelModal(booking: BookingItem) {
    setCancelBooking(booking);
    setCancelReason("");
    setCancelTouched(false);
    setDetailBooking(null);
  }

  const isCancelValid =
    cancelReason.trim().length > 0 && cancelReason.trim().length <= 500;

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumb={[{ label: "Admin" }, { label: "Lịch hẹn" }]}
        title="Quản lý lịch hẹn"
        subtitle="Xem và quản lý toàn bộ lịch hẹn trong hệ thống"
      />

      <BookingFilterBar
        keyword={keyword}
        searchType={searchType}
        statusFilter={statusFilter}
        workDate={workDate}
        onKeywordChange={(v) => handleFilterChange(() => setKeyword(v))}
        onSearchTypeChange={(v) => handleFilterChange(() => setSearchType(v))}
        onStatusFilterChange={(v) =>
          handleFilterChange(() => setStatusFilter(v))
        }
        onWorkDateChange={(v) => handleFilterChange(() => setWorkDate(v))}
        onSearch={() => {}}
        onReset={handleResetFilters}
      />

      <PageSizeSelect
        value={pageSize}
        onChange={(s) => {
          setPageSize(s);
          setCurrentPage(0);
        }}
      />

      <BookingTable
        loading={loading}
        isInitialLoad={isInitialLoad}
        bookings={bookings}
        pageSize={pageSize}
        currentPage={currentPage}
        totalPages={totalPages}
        totalElements={totalElements}
        markingPaid={markingPaid}
        onRowClick={setDetailBooking}
        onOpenCancel={openCancelModal}
        onMarkPaid={handleMarkPaid}
        onPageChange={setCurrentPage}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setCurrentPage(0);
        }}
        onReset={handleResetFilters}
      />

      {detailBooking && (
        <BookingDetailModal
          booking={detailBooking}
          markingPaid={markingPaid}
          onClose={() => setDetailBooking(null)}
          onMarkPaid={handleMarkPaid}
          onOpenCancel={openCancelModal}
        />
      )}

      {cancelBooking && (
        <BookingCancelModal
          booking={cancelBooking}
          cancelReason={cancelReason}
          cancelTouched={cancelTouched}
          cancelSubmitting={cancelSubmitting}
          isCancelValid={isCancelValid}
          onReasonChange={setCancelReason}
          onBlur={() => setCancelTouched(true)}
          onClose={() => setCancelBooking(null)}
          onConfirm={() => {
            setCancelTouched(true);
            if (isCancelValid) handleCancelConfirm();
          }}
        />
      )}
    </div>
  );
}
