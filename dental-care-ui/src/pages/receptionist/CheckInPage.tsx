// Trang quản lý danh sách lịch hẹn trong ngày dành cho lễ tân để thực hiện tiếp nhận bệnh nhân và dời lịch khẩn cấp
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { Clock, UserCheck, ArrowLeftRight } from "lucide-react";
import { getTodayBookings, checkIn } from "../../api/receptionistApi";
import type { BookingTaskResponse } from "../../api/doctorBookingApi";
import { getErrorMessage } from "../../utils/errorUtils";
import EmergencyRescheduleModal from "./EmergencyRescheduleModal";
import StatusBadge from "../../components/ui/StatusBadge";
import Pagination from "../../components/ui/Pagination";
import PageHeader from "../../components/ui/PageHeader";
import FilterBar, { FilterSearch, FilterDate, FilterSelect } from "../../components/ui/FilterBar";
import TableSkeletonBody from "../../components/ui/TableSkeletonBody";
import { getBookingStatusVariant, getBookingStatusLabel } from "../../utils/bookingUtils";

// Định dạng HH:mm từ LocalTime "HH:mm:ss"
const fmtTime = (t: string): string => t?.slice(0, 5) ?? "—";

// Lấy ngày hôm nay dạng yyyy-MM-dd
const todayIso = (): string => new Date().toLocaleDateString("sv-SE");

// Các lựa chọn filter status dành cho lễ tân
const STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: 1, label: "Đã xác nhận" },
  { value: 2, label: "Đã vào phòng chờ" },
  { value: 3, label: "Đang khám" },
];

const PAGE_SIZE = 20;

export default function CheckInPage() {
  // Filter state
  const [date, setDate] = useState<string>(todayIso());
  const [statusFilter, setStatusFilter] = useState<number | "">("");
  const [keyword, setKeyword] = useState<string>("");
  const [keywordInput, setKeywordInput] = useState<string>("");

  // Data state
  const [bookings, setBookings] = useState<BookingTaskResponse[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);

  // isInitialLoad: true khi chưa có data lần nào (skeleton), false từ lần 2 trở đi (mờ rows cũ)
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  // Submitting state theo bookingId — tránh double-click
  const [submitting, setSubmitting] = useState<string | null>(null);

  // Modal dời lịch khẩn cấp
  const [rescheduleTarget, setRescheduleTarget] = useState<{
    bookingId: string;
    patientName: string;
    startTime: string;
    endTime: string;
  } | null>(null);

  // Fetch danh sách booking theo ngày, filter, phân trang
  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getTodayBookings({
        date,
        keyword,
        status: statusFilter,
        page,
        size: PAGE_SIZE,
      });
      const d = res.data.data;
      setBookings(d.content);
      setTotalElements(d.totalElements);
      setTotalPages(d.totalPages);
      setIsInitialLoad(false);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải danh sách booking"));
    } finally {
      setLoading(false);
    }
  }, [date, keyword, statusFilter, page]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleSearch = () => {
    setPage(0);
    setKeyword(keywordInput);
  };

  const handleDateChange = (val: string) => {
    setDate(val);
    setPage(0);
    setIsInitialLoad(true);
  };

  const handleStatusChange = (val: string) => {
    setStatusFilter(val === "" ? "" : Number(val));
    setPage(0);
  };

  // Tiếp nhận bệnh nhân vào khám: CONFIRMED (1) → IN_PROGRESS (3)
  const handleCheckIn = async (bookingId: string) => {
    setSubmitting(bookingId);
    try {
      await checkIn(bookingId);
      toast.success("Xác nhận thành công! Bệnh nhân đang được tiếp nhận khám.");
      // Cập nhật local state ngay, không reload toàn trang
      setBookings((prev) =>
        prev.map((b) =>
          b.bookingId === bookingId ? { ...b, bookingStatus: 3 } : b,
        ),
      );
    } catch (err) {
      toast.error(getErrorMessage(err, "Check-in thất bại, vui lòng thử lại"));
    } finally {
      setSubmitting(null);
    }
  };

  // Nhãn ngày cho subtitle header
  const dateLabel = new Date(date + "T00:00:00").toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return (
    <div className="space-y-5 animate-fadeIn">
      <PageHeader
        breadcrumb={[{ label: "Lễ tân" }, { label: "Tiếp nhận" }]}
        title="Tiếp nhận bệnh nhân"
        subtitle={`${dateLabel} — ${totalElements} lịch hẹn`}
        action={
          <button
            className="btn btn-secondary text-sm"
            onClick={() => fetchBookings()}
            disabled={loading}
          >
            Làm mới
          </button>
        }
      />

      <FilterBar>
        <FilterDate value={date} onChange={handleDateChange} />
        <FilterSelect
          value={statusFilter}
          onChange={handleStatusChange}
          options={STATUS_OPTIONS}
        />
        <FilterSearch
          value={keywordInput}
          onChange={setKeywordInput}
          onSearch={handleSearch}
          placeholder="Tên bệnh nhân hoặc mã booking..."
        />
      </FilterBar>

      <div className="card p-0 overflow-x-auto">
        <table className="data-table w-full">
          <thead>
            <tr>
              <th>Giờ khám</th>
              <th>Mã booking</th>
              <th>Bệnh nhân</th>
              <th>Bác sĩ</th>
              <th>Phòng</th>
              <th>Trạng thái</th>
              <th className="text-center">Hành động</th>
            </tr>
          </thead>
          <tbody>
            {/* Lần đầu load: skeleton */}
            {isInitialLoad && loading && <TableSkeletonBody cols={7} rows={8} />}

            {/* Empty state */}
            {!isInitialLoad && !loading && bookings.length === 0 && (
              <tr>
                <td colSpan={7} className="py-4">
                  <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center mx-4">
                    <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
                      <Clock size={18} className="text-neutral-400" />
                    </div>
                    <p className="text-sm font-medium text-neutral-600">Không có lịch hẹn nào</p>
                    <p className="text-xs text-neutral-400 mt-1">
                      Chưa có lịch hẹn nào trong ngày{" "}
                      {new Date(date + "T00:00:00").toLocaleDateString("vi-VN")}.
                    </p>
                  </div>
                </td>
              </tr>
            )}

            {/* Rows — mờ khi đang refetch */}
            {!isInitialLoad && bookings.map((b) => {
              const isToday = b.scheduledDate === todayIso();
              const isConfirmed = b.bookingStatus === 1 && isToday;
              const isSubmitting = submitting === b.bookingId;
              const canReschedule = (b.bookingStatus === 2 || b.bookingStatus === 3) && isToday;

              return (
                <tr
                  key={b.bookingId}
                  className={`transition-opacity duration-200 ${loading ? "opacity-40" : "opacity-100"}`}
                >
                  <td className="font-medium text-neutral-700 whitespace-nowrap">
                    {fmtTime(b.startTime)} – {fmtTime(b.endTime)}
                  </td>
                  <td className="text-xs text-neutral-500 whitespace-nowrap">
                    {b.bookingCode}
                  </td>
                  <td>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-sm font-medium text-neutral-800">{b.patientName}</span>
                      <span className="text-xs text-neutral-400">
                        {b.patientCode}
                        {b.patientPhone ? ` · ${b.patientPhone}` : ""}
                      </span>
                    </div>
                  </td>
                  <td className="text-neutral-600">{b.doctorName ?? "—"}</td>
                  <td className="text-neutral-500">{b.roomName ?? "—"}</td>
                  <td>
                    <StatusBadge
                      label={getBookingStatusLabel(b.bookingStatus)}
                      variant={getBookingStatusVariant(b.bookingStatus)}
                    />
                  </td>
                  <td className="text-center">
                    <div className="flex items-center justify-center gap-1.5 flex-wrap">
                      {isConfirmed && (
                        <button
                          className="btn btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1.5"
                          disabled={isSubmitting}
                          onClick={() => handleCheckIn(b.bookingId)}
                        >
                          {isSubmitting ? (
                            <span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <UserCheck size={13} />
                          )}
                          Xác nhận vào khám
                        </button>
                      )}
                      {canReschedule && (
                        <button
                          className="btn btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5"
                          onClick={() =>
                            setRescheduleTarget({
                              bookingId: b.bookingId,
                              patientName: b.patientName,
                              startTime: b.startTime,
                              endTime: b.endTime,
                            })
                          }
                        >
                          <ArrowLeftRight size={13} />
                          Dời lịch
                        </button>
                      )}
                      {!isConfirmed && !canReschedule && b.bookingStatus === 1 && !isToday && (
                        <span className="text-xs text-yellow-500" title={`Chỉ tiếp nhận được vào đúng ngày khám (${b.scheduledDate})`}>
                          Không phải hôm nay
                        </span>
                      )}
                      {!isConfirmed && !canReschedule && b.bookingStatus !== 1 && (
                        <span className="text-xs text-neutral-300">—</span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        totalElements={totalElements}
        itemLabel="lịch hẹn"
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />

      {rescheduleTarget && (
        <EmergencyRescheduleModal
          bookingId={rescheduleTarget.bookingId}
          patientName={rescheduleTarget.patientName}
          currentStartTime={rescheduleTarget.startTime}
          currentEndTime={rescheduleTarget.endTime}
          onClose={() => setRescheduleTarget(null)}
          onSuccess={(newStartTime) => {
            setBookings((prev) =>
              prev.map((b) =>
                b.bookingId === rescheduleTarget.bookingId
                  ? { ...b, startTime: newStartTime }
                  : b
              )
            );
            setRescheduleTarget(null);
          }}
        />
      )}
    </div>
  );
}
