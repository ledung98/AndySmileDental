// Tab lịch hẹn — Admin xem booking của bác sĩ, filter nhanh theo loại ngày, lọc trạng thái, xem phiếu khám
import { useState, useCallback } from "react";
import { Eye, X } from "lucide-react";
import { getAdminBookingsByDoctorRange } from "../../../../api/bookingApi";
import { getAdminMedicalRecordByBooking } from "../../../../api/medicalRecordApi";
import type { BookingItem } from "../../../../types/booking";
import type { MedicalRecordResponse } from "../../../../api/medicalRecordApi";
import StatusBadge from "../../../../components/ui/StatusBadge";
import { getBookingStatusVariant } from "../../../../utils/bookingUtils";
import DialogA11y from "../../../../components/shared/DialogA11y";
import useAutoLoad from "../../../../hooks/useAutoLoad";

type QuickFilter = "today" | "upcoming" | "done" | "cancelled" | "all";

const QUICK_FILTERS: { key: QuickFilter; label: string }[] = [
  { key: "today", label: "Hôm nay" },
  { key: "upcoming", label: "Sắp tới" },
  { key: "done", label: "Hoàn thành" },
  { key: "cancelled", label: "Đã huỷ" },
  { key: "all", label: "Tất cả" },
];

function toLocalDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Tính toDate cho filter "upcoming": 30 ngày tới
function getUpcomingEnd(): string {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return toLocalDateStr(d);
}

function formatTime(t: string | null | undefined) {
  if (!t) return "—";
  return t.slice(0, 5);
}

// Chuyển quick filter thành params fromDate/toDate/status
function buildDateParams(qf: QuickFilter): {
  fromDate?: string;
  toDate?: string;
  status?: number;
} {
  const today = toLocalDateStr(new Date());
  if (qf === "today") return { fromDate: today, toDate: today };
  if (qf === "upcoming") return { fromDate: today, toDate: getUpcomingEnd() };
  if (qf === "done") return { status: 4 };
  if (qf === "cancelled") return { status: 5 };
  return {};
}

function RecordRow({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div className="space-y-0.5">
      <p className="text-xs text-neutral-400">{label}</p>
      <p className="text-sm text-neutral-800 whitespace-pre-line">{value}</p>
    </div>
  );
}

interface Props {
  staffId: string;
}

export default function DoctorBookingTab({ staffId }: Props) {
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("upcoming");
  const [statusFilter, setStatusFilter] = useState<number | "">("");
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);

  // State modal phiếu khám
  const [selectedBooking, setSelectedBooking] = useState<BookingItem | null>(null);
  const [medicalRecord, setMedicalRecord] = useState<MedicalRecordResponse | null>(null);
  const [loadingRecord, setLoadingRecord] = useState(false);
  const [recordError, setRecordError] = useState<string | null>(null);

  // Xây params từ quick filter + status filter
  const buildParams = useCallback(() => {
    const dateParams = buildDateParams(quickFilter);
    return {
      staffId,
      ...dateParams,
      // Nếu quick filter đã chọn status thì status filter dropdown bổ sung không ghi đè
      status: dateParams.status !== undefined ? dateParams.status : (statusFilter !== "" ? statusFilter : undefined),
      page,
      size: 10,
    };
  }, [staffId, quickFilter, statusFilter, page]);

  const fetchBookings = useCallback(() => {
    if (!staffId) return;
    setLoading(true);
    getAdminBookingsByDoctorRange(buildParams())
      .then((res) => {
        const data = res.data.data;
        setBookings(data.content ?? []);
        setTotalPages(data.totalPages ?? 0);
        setTotal(data.totalElements ?? 0);
      })
      .catch(() => setBookings([]))
      .finally(() => setLoading(false));
  }, [staffId, buildParams]);

  useAutoLoad(fetchBookings);

  // Đổi quick filter: reset page về 0 và xoá status filter dropdown
  const handleQuickFilter = (qf: QuickFilter) => {
    setQuickFilter(qf);
    setStatusFilter("");
    setPage(0);
  };

  // Mở modal phiếu khám — block sớm các status chắc chắn chưa có phiếu, còn lại gọi API
  const openMedicalRecord = async (booking: BookingItem) => {
    setSelectedBooking(booking);
    setMedicalRecord(null);
    setRecordError(null);
    const NO_RECORD_STATUSES = [0, 1, 5, 6]; // chờ xác nhận, đã xác nhận, huỷ, không đến
    if (NO_RECORD_STATUSES.includes(booking.bookingStatus)) {
      setRecordError("Phiếu khám chưa có cho lượt khám này.");
      return;
    }
    setLoadingRecord(true);
    try {
      const res = await getAdminMedicalRecordByBooking(booking.bookingId);
      setMedicalRecord(res.data.data);
    } catch {
      setRecordError("Chưa có phiếu khám cho lượt khám này.");
    } finally {
      setLoadingRecord(false);
    }
  };

  const closeModal = () => {
    setSelectedBooking(null);
    setMedicalRecord(null);
    setRecordError(null);
  };

  // Ẩn dropdown status khi quick filter đã gắn status cố định
  const qfHasFixedStatus = quickFilter === "done" || quickFilter === "cancelled";

  return (
    <div className="space-y-4">
      {/* Nút filter nhanh */}
      <div className="flex flex-wrap gap-2">
        {QUICK_FILTERS.map((qf) => (
          <button
            key={qf.key}
            onClick={() => handleQuickFilter(qf.key)}
            className={`btn text-sm ${quickFilter === qf.key ? "btn-primary" : "btn-secondary"}`}
          >
            {qf.label}
          </button>
        ))}
      </div>

      {/* Dropdown trạng thái — ẩn khi quick filter đã cố định status */}
      {!qfHasFixedStatus && (
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value !== "" ? Number(e.target.value) : "");
              setPage(0);
            }}
            className="form-input text-sm w-48"
          >
            <option value="">Tất cả trạng thái</option>
            <option value={0}>Chờ xác nhận</option>
            <option value={1}>Đã xác nhận</option>
            <option value={2}>Đã check-in</option>
            <option value={3}>Đang khám</option>
            <option value={4}>Hoàn thành</option>
            <option value={5}>Đã huỷ</option>
            <option value={6}>Không đến</option>
            <option value={7}>Chờ thanh toán</option>
          </select>
          {!loading && (
            <span className="text-sm text-neutral-400">{total} lịch hẹn</span>
          )}
        </div>
      )}

      {loading && !qfHasFixedStatus && (
        <span className="text-sm text-neutral-400 block">{total} lịch hẹn</span>
      )}

      {/* Skeleton */}
      {loading && (
        <div className="space-y-2 animate-pulse">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 bg-neutral-100 rounded-xl" />
          ))}
        </div>
      )}

      {!loading && bookings.length === 0 && (
        <div className="text-center py-16 text-neutral-400 text-sm">
          Không có lịch hẹn nào phù hợp bộ lọc
        </div>
      )}

      {!loading && bookings.length > 0 && (
        <div className="space-y-2">
          {bookings.map((b) => (
            <div
              key={b.bookingId}
              className="card p-4 flex flex-wrap items-center gap-4"
            >
              {/* Ngày giờ */}
              <div className="shrink-0 text-center min-w-20">
                <p className="text-sm font-medium text-neutral-800">{formatTime(b.startTime)}</p>
                <p className="text-xs text-neutral-400">{b.workDate}</p>
              </div>

              {/* Thông tin bệnh nhân */}
              <div className="flex-1 min-w-40">
                <p className="text-sm font-medium text-neutral-800">{b.patientName}</p>
                <p className="text-xs text-neutral-400 mt-0.5">{b.patientPhone}</p>
                <p className="text-xs text-neutral-400">{b.serviceName}</p>
              </div>

              {/* Mã booking */}
              <div className="shrink-0 hidden md:block">
                <p className="text-xs font-mono text-neutral-400">{b.bookingCode}</p>
              </div>

              {/* Badge trạng thái */}
              <StatusBadge
                label={b.bookingStatusLabel}
                variant={getBookingStatusVariant(b.bookingStatus)}
              />

              {/* Nút xem phiếu khám */}
              <button
                className="btn btn-secondary flex items-center gap-1.5 text-xs shrink-0"
                onClick={() => openMedicalRecord(b)}
              >
                <Eye size={13} /> Phiếu khám
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Phân trang */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            className="btn btn-secondary text-xs"
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
          >
            Trước
          </button>
          <span className="text-sm text-neutral-500">
            Trang {page + 1} / {totalPages}
          </span>
          <button
            className="btn btn-secondary text-xs"
            disabled={page >= totalPages - 1}
            onClick={() => setPage((p) => p + 1)}
          >
            Tiếp
          </button>
        </div>
      )}

      {/* Modal xem phiếu khám */}
      {selectedBooking && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-xs">
          <DialogA11y onClose={closeModal} />
          <div className="card w-full max-w-2xl max-h-[85vh] flex flex-col p-0 overflow-hidden">
            {/* Header */}
            <div className="p-4 border-b border-neutral-100 flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-base font-medium text-neutral-800">
                  Phiếu khám — {selectedBooking.patientName}
                </h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  {selectedBooking.bookingCode} · {selectedBooking.workDate} · {formatTime(selectedBooking.startTime)}
                </p>
              </div>
              <button className="btn btn-secondary p-1.5" onClick={closeModal}>
                <X size={16} />
              </button>
            </div>

            {/* Nội dung */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {loadingRecord && (
                <div className="space-y-3 animate-pulse">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-12 bg-neutral-100 rounded-lg" />
                  ))}
                </div>
              )}

              {recordError && (
                <div className="text-center py-10 text-neutral-400 text-sm">{recordError}</div>
              )}

              {!loadingRecord && medicalRecord && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-4">
                    <RecordRow label="Bác sĩ" value={medicalRecord.doctorName} />
                    <RecordRow label="Bệnh nhân" value={medicalRecord.patientName} />
                    <RecordRow label="Mã bệnh nhân" value={medicalRecord.patientCode} />
                    <RecordRow label="Vị trí răng" value={medicalRecord.toothPosition} />
                    <RecordRow label="Chẩn đoán ban đầu" value={medicalRecord.initialDiagnosis} />
                    <RecordRow label="Ngày tái khám" value={medicalRecord.reExaminationDate ?? null} />
                  </div>

                  {medicalRecord.entries && medicalRecord.entries.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="text-xs font-medium text-neutral-400 uppercase tracking-widest border-t border-neutral-100 pt-3">
                        Chi tiết khám ({medicalRecord.entries.length} lần)
                      </h3>
                      {medicalRecord.entries.map((entry, idx) => (
                        <div key={entry.recordEntryId} className="border border-neutral-100 rounded-xl p-4 space-y-3">
                          <p className="text-xs font-medium text-teal-600">Lần {idx + 1} — {entry.visitDate}</p>
                          <div className="grid grid-cols-2 gap-3">
                            <RecordRow label="Lý do khám" value={entry.chiefComplaint} />
                            <RecordRow label="Kết quả thăm khám" value={entry.examinationNote} />
                            <RecordRow label="Ghi chú điều trị" value={entry.treatmentNote} />
                            <RecordRow label="Vật liệu sử dụng" value={entry.usedMaterials} />
                            {entry.procedureDetail && (
                              <RecordRow label="Chi tiết thủ thuật" value={entry.procedureDetail} />
                            )}
                            {entry.bracketType && (
                              <RecordRow label="Loại mắc cài" value={entry.bracketType} />
                            )}
                            {entry.adjustmentNote && (
                              <RecordRow label="Ghi chú niềng" value={entry.adjustmentNote} />
                            )}
                            {entry.implantBrand && (
                              <RecordRow
                                label="Nhãn implant"
                                value={`${entry.implantBrand} ${entry.implantSize ?? ""}`}
                              />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
