// Vận hành trong ngày dạng bảng luồng: Cần xác nhận đến → Hàng chờ khám → Chờ thanh toán.
// Thay cho ba tab cũ; dải giai đoạn vừa đếm số vừa lọc cột; thu tiền mở panel bên phải, không rời trang.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Plus, RefreshCw, Search } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import { checkIn, getTodayBookings } from "../../api/receptionistApi";
import { acknowledgeReceptionistAvailabilitySignal, getReceptionistAvailabilitySignals, getReceptionistQueue } from "../../api/queueApi";
import { getPendingInvoices } from "../../api/cashierApi";
import { getReceptionistPrescription, getReceptionistPrescriptionPdf } from "../../api/prescriptionApi";
import type { BookingTaskResponse } from "../../api/doctorBookingApi";
import type { InvoiceResponse } from "../../api/invoiceApi";
import type { DoctorAvailabilitySignal, QueueEntrySummary } from "../../types/queue";
import { useSseStream } from "../../hooks/useSseStream";
import useDebounce from "../../hooks/useDebounce";
import useNow from "../../hooks/useNow";
import { getCommandErrorMessage, getErrorMessage } from "../../utils/errorUtils";
import { createIdempotencyKey } from "../../utils/idempotency";
import { formatDoctorName } from "../../utils/formatUtils";
import ReceptionistQueueBoard from "./ReceptionistQueueBoard";
import TransferDoctorModal from "./TransferDoctorModal";
import LateRescheduleModal from "./LateRescheduleModal";
import PaymentDrawer from "./CheckInPage/PaymentDrawer";
import { ArrivalsLane, Lane, PaymentsLane, ReadOnlyList } from "./CheckInPage/OpsLanes";
import { inProgressRows, minutesLateToday, todayIso } from "./CheckInPage/checkInPageUtils";
import useAutoLoad from "../../hooks/useAutoLoad";

type Stage = "all" | "arrivals" | "queue" | "inProgress" | "payments" | "done";

interface CheckInPageProps {
  adminMode?: boolean;
}

const REFRESH_MS = 30_000;

// has: ca có đơn, none: ca chưa kê đơn, error: không tải được trạng thái đơn
type PrescriptionStatus = "has" | "none" | "error";

// Dòng chữ hiện ở cột hành động khi ca không in được đơn; "has" để undefined nên hiện nút In đơn thuốc
const NOTE_BY_STATUS: Record<PrescriptionStatus | "checking", string | undefined> = {
  checking: "Đang kiểm tra đơn...",
  none: "Không có đơn thuốc",
  error: "Chưa tải được đơn thuốc, sẽ thử lại sau",
  has: undefined,
};

// Lọc theo tên, mã bệnh nhân, mã lịch hoặc số điện thoại, không phân biệt hoa thường và dấu cách thừa
const matches = (keyword: string, ...values: (string | null | undefined)[]) => {
  if (!keyword) return true;
  const needle = keyword.toLowerCase().replace(/\s+/g, "");
  return values.some(value => value?.toLowerCase().replace(/\s+/g, "").includes(needle));
};

export default function CheckInPage({ adminMode = false }: CheckInPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const searchRef = useRef<HTMLInputElement>(null);
  const [date, setDate] = useState(todayIso);
  const [searchInput, setSearchInput] = useState("");
  const keyword = useDebounce(searchInput.trim(), 300);
  // Giữ tương thích link cũ: ?tab=payments mở sẵn cột thanh toán, ?tab=arrivals cột xác nhận đến, ?tab=queue cột hàng chờ
  const [stage, setStage] = useState<Stage>(() => {
    const tab = searchParams.get("tab");
    return tab === "payments" ? "payments" : tab === "arrivals" ? "arrivals" : tab === "queue" ? "queue" : "all";
  });

  const [arrivals, setArrivals] = useState<BookingTaskResponse[]>([]);
  const [doneBookings, setDoneBookings] = useState<BookingTaskResponse[]>([]);
  const [queueEntries, setQueueEntries] = useState<QueueEntrySummary[]>([]);
  const [calledPatients, setCalledPatients] = useState<QueueEntrySummary[]>([]);
  const [signals, setSignals] = useState<DoctorAvailabilitySignal[]>([]);
  const [invoices, setInvoices] = useState<InvoiceResponse[]>([]);
  const [loading, setLoading] = useState({ arrivals: true, queue: true, payments: true });
  const [errors, setErrors] = useState<string[]>([]);

  const [submittingBookingId, setSubmittingBookingId] = useState<string | null>(null);
  const [acknowledgingSignalId, setAcknowledgingSignalId] = useState<string | null>(null);
  const [lateRescheduleTarget, setLateRescheduleTarget] = useState<BookingTaskResponse | null>(null);
  const [transferTarget, setTransferTarget] = useState<BookingTaskResponse | null>(null);
  const [payingInvoice, setPayingInvoice] = useState<InvoiceResponse | null>(null);
  const checkInKeys = useRef(new Map<string, string>());
  // Trạng thái đơn thuốc của từng ca hoàn tất: có đơn, không có đơn, hoặc không tải được
  const [prescriptionStatus, setPrescriptionStatus] = useState<Record<string, PrescriptionStatus>>({});
  const prescriptionStatusRef = useRef<Record<string, PrescriptionStatus>>({});
  const isToday = date === todayIso();

  const setSectionError = (section: string, failed: boolean) =>
    setErrors(current => failed ? (current.includes(section) ? current : [...current, section]) : current.filter(item => item !== section));

  // Lịch chưa xác nhận đến (status 1) và lịch đã hoàn tất (status 4) của ngày đang xem
  const fetchArrivals = useCallback(async () => {
    try {
      const [pendingRes, doneRes] = await Promise.all([
        getTodayBookings({ date, keyword, status: 1, page: 0, size: 100 }),
        getTodayBookings({ date, keyword, status: 4, page: 0, size: 100 }),
      ]);
      setArrivals(pendingRes.data.data.content);
      setDoneBookings(doneRes.data.data.content);
      setSectionError("arrivals", false);
    } catch (error) {
      setSectionError("arrivals", true);
      toast.error(getErrorMessage(error, "Không thể tải lịch hẹn"));
    } finally {
      setLoading(current => ({ ...current, arrivals: false }));
    }
  }, [date, keyword]);

  // Hàng chờ theo bác sĩ, ca đang khám và tín hiệu bác sĩ rảnh (tín hiệu chỉ có ý nghĩa với hôm nay)
  const fetchQueue = useCallback(async () => {
    try {
      const [queueRes, signalRes] = await Promise.all([
        getReceptionistQueue({ date }),
        isToday ? getReceptionistAvailabilitySignals() : Promise.resolve(null),
      ]);
      setQueueEntries(queueRes.data.data.entries);
      setCalledPatients(queueRes.data.data.calledPatients ?? []);
      setSignals(signalRes?.data.data ?? []);
      setSectionError("queue", false);
    } catch (error) {
      setSectionError("queue", true);
      toast.error(getErrorMessage(error, "Không thể tải hàng chờ"));
    } finally {
      setLoading(current => ({ ...current, queue: false }));
    }
  }, [date, isToday]);

  // Hoá đơn đang chờ thu, tìm theo cùng từ khoá với ô tìm chung
  const fetchPayments = useCallback(async () => {
    try {
      const response = await getPendingInvoices({ keyword: keyword || undefined, page: 0, size: 50 });
      setInvoices(response.data.data.content);
      setSectionError("payments", false);
    } catch (error) {
      setSectionError("payments", true);
      toast.error(getErrorMessage(error, "Không thể tải hoá đơn chờ thu"));
    } finally {
      setLoading(current => ({ ...current, payments: false }));
    }
  }, [keyword]);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchArrivals(), fetchQueue(), fetchPayments()]);
  }, [fetchArrivals, fetchQueue, fetchPayments]);

  useAutoLoad(fetchArrivals);
  useAutoLoad(fetchQueue);
  useAutoLoad(fetchPayments);

  // SSE báo thay đổi thì đọc lại đúng cột liên quan; polling 30 giây làm dự phòng khi mất kết nối
  useSseStream({
    onEvent: (event) => {
      if (event.type === "ARRIVALS_CHANGED" || event.type === "BOOKING_CREATED") void fetchArrivals();
      if (event.type === "BOOKING_CHECKED_IN" || event.type === "PATIENT_CALLED" || event.type === "BOOKING_CANCELLED") { void fetchArrivals(); void fetchQueue(); }
      if (event.type === "PAYMENT_COMPLETED") { void fetchPayments(); void fetchArrivals(); }
      if (event.type === "AVAILABILITY_SIGNAL_CHANGED") void fetchQueue();
    },
    onFirstOpen: () => { void refreshAll(); },
    onReconnect: () => { void refreshAll(); },
  });
  useEffect(() => {
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void refreshAll(); }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [refreshAll]);

  // Kiểm tra đơn thuốc cho các ca hoàn tất chưa biết trạng thái hoặc đã lỗi trước đó, không gọi lại ca đã có kết quả
  useEffect(() => {
    const known = prescriptionStatusRef.current;
    const pending = doneBookings.filter(booking => known[booking.bookingId] === undefined || known[booking.bookingId] === "error");
    if (pending.length === 0) return;
    let cancelled = false;
    void Promise.all(pending.map(async (booking): Promise<[string, PrescriptionStatus]> => {
      try {
        const response = await getReceptionistPrescription(booking.bookingId);
        return [booking.bookingId, response.data.data !== null ? "has" : "none"];
      } catch {
        return [booking.bookingId, "error"];
      }
    })).then(entries => {
      if (cancelled) return;
      const next = { ...prescriptionStatusRef.current, ...Object.fromEntries(entries) };
      prescriptionStatusRef.current = next;
      setPrescriptionStatus(next);
    });
    return () => { cancelled = true; };
  }, [doneBookings]);

  // Phím "/" đưa con trỏ vào ô tìm chung, trừ khi đang gõ trong một ô khác
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key !== "/" || target.closest("input, textarea, select, [contenteditable='true']")) return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  // Xác nhận bệnh nhân đến khám, giữ khoá idempotency cho lần thử lại cùng ca
  const handleCheckIn = async (bookingId: string) => {
    if (submittingBookingId) return;
    const key = checkInKeys.current.get(bookingId) ?? createIdempotencyKey();
    checkInKeys.current.set(bookingId, key);
    setSubmittingBookingId(bookingId);
    try {
      await checkIn(bookingId, key);
      checkInKeys.current.delete(bookingId);
      toast.success("Đã xác nhận bệnh nhân đến khám và đưa vào hàng chờ.");
      setArrivals(current => current.filter(booking => booking.bookingId !== bookingId));
      await Promise.all([fetchArrivals(), fetchQueue()]);
    } catch (error) {
      toast.error(getCommandErrorMessage(error, "Không thể xác nhận bệnh nhân đến khám, vui lòng thử lại"));
      await fetchArrivals();
    } finally {
      setSubmittingBookingId(null);
    }
  };

  // Tắt tín hiệu bác sĩ rảnh sau khi lễ tân đã xếp bệnh nhân
  const handleAcknowledgeSignal = async (signalId: string) => {
    setAcknowledgingSignalId(signalId);
    try {
      await acknowledgeReceptionistAvailabilitySignal(signalId);
      toast.success("Đã tắt báo rảnh của bác sĩ.");
      await fetchQueue();
    } catch (error) {
      toast.error(getCommandErrorMessage(error, "Không thể cập nhật tín hiệu bác sĩ"));
    } finally {
      setAcknowledgingSignalId(null);
    }
  };

  // Hàng chờ và ca đang khám lọc theo ô tìm chung ở phía giao diện
  const filteredQueue = useMemo(() => queueEntries.filter(entry => matches(keyword, entry.patientName, entry.patientCode, entry.bookingCode)), [queueEntries, keyword]);
  const filteredCalled = useMemo(() => calledPatients.filter(entry => matches(keyword, entry.patientName, entry.patientCode, entry.bookingCode)), [calledPatients, keyword]);
  const lateCount = arrivals.filter(booking => minutesLateToday(booking.startTime, isToday) > 0).length;
  const now = useNow();
  const longestWait = filteredQueue.reduce((max, entry) => Math.max(max, Math.floor((now - new Date(entry.enteredAt).getTime()) / 60_000)), 0);
  const totalToday = arrivals.length + filteredQueue.length + filteredCalled.length + invoices.length + doneBookings.length;

  const stages: { key: Stage; label: string; count: number; note: string; noteClass: string }[] = [
    { key: "all", label: "Tất cả", count: totalToday, note: "", noteClass: "" },
    { key: "arrivals", label: "Cần xác nhận đến", count: arrivals.length, note: lateCount > 0 ? `${lateCount} trễ` : "", noteClass: "font-medium text-danger" },
    { key: "queue", label: "Chờ khám", count: filteredQueue.length, note: longestWait > 0 ? `lâu nhất ${longestWait >= 1440 ? `${Math.floor(longestWait / 1440)} ngày` : longestWait >= 60 ? `${Math.floor(longestWait / 60)} giờ` : `${longestWait} phút`}` : "", noteClass: longestWait >= 20 ? "font-medium text-warning" : "text-muted" },
    { key: "inProgress", label: "Đang khám", count: filteredCalled.length, note: "", noteClass: "" },
    { key: "payments", label: "Chờ thanh toán", count: invoices.length, note: "", noteClass: "" },
    { key: "done", label: "Hoàn tất", count: doneBookings.length, note: "", noteClass: "" },
  ];

  const show = (lane: Stage) => stage === "all" || stage === lane;
  const anyLoading = loading.arrivals || loading.queue || loading.payments;

  return (
    <div className="space-y-4 animate-fadeIn">
      <PageHeader
        breadcrumb={[{ label: adminMode ? "Quản trị" : "Lễ tân" }, { label: "Vận hành trong ngày" }]}
        title={adminMode ? "Điều phối phòng khám" : "Vận hành trong ngày"}
        subtitle="Theo đường đi của bệnh nhân: xác nhận đến, chờ khám, thanh toán"
      />

      <div className="card flex flex-wrap items-end gap-3 p-4">
        <div className="flex min-w-0 flex-[999_1_320px] flex-col gap-1.5">
          <label htmlFor="ops-search" className="text-[13px] font-medium text-muted">Tìm bệnh nhân ở mọi bước</label>
          <div className="relative">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              id="ops-search"
              ref={searchRef}
              type="search"
              value={searchInput}
              onChange={event => setSearchInput(event.target.value)}
              placeholder="Nguyễn Văn A, 0901 234 567, AND-1127"
              className="form-input form-input-icon-left min-h-11 pr-10"
            />
            <kbd aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-line px-1.5 text-xs text-muted">/</kbd>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="ops-date" className="text-[13px] font-medium text-muted">Ngày khám</label>
          <input id="ops-date" type="date" value={date} onChange={event => { setLoading({ arrivals: true, queue: true, payments: false }); setDate(event.target.value); }} className="form-input min-h-11 w-auto" />
        </div>
        <button type="button" className="btn btn-secondary min-h-11" onClick={() => void refreshAll()} disabled={anyLoading}>
          <RefreshCw size={16} aria-hidden="true" className={anyLoading ? "animate-spin motion-reduce:animate-none" : ""} /> Làm mới
        </button>
        {!adminMode && (
          <button type="button" className="btn btn-primary min-h-11" onClick={() => navigate("/receptionist/walkin")}>
            <Plus size={18} aria-hidden="true" /> Tiếp nhận khách vãng lai
          </button>
        )}
      </div>

      <nav aria-label="Lọc theo giai đoạn" className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {stages.map(item => (
          <button
            key={item.key}
            type="button"
            aria-pressed={stage === item.key}
            onClick={() => setStage(item.key)}
            className={`flex min-h-16 flex-col items-start gap-0.5 rounded-xl px-3.5 py-2.5 text-left transition-colors ${stage === item.key ? "border-2 border-brand bg-brand-soft" : "border border-line bg-surface-raised hover:border-brand/40"}`}
          >
            <span className="text-[13px] font-medium text-muted">{item.label}</span>
            <span className="flex items-baseline gap-2">
              <span className="text-xl font-medium tabular-nums text-ink">{item.count}</span>
              {item.note && <span className={`text-xs ${item.noteClass}`}>{item.note}</span>}
            </span>
          </button>
        ))}
      </nav>

      {errors.length > 0 && (
        <p role="status" className="rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger">
          Một phần dữ liệu chưa tải được. Bảng đang hiển thị dữ liệu lần trước, bấm Làm mới để thử lại.
        </p>
      )}

      <div className="flex flex-wrap items-start gap-3.5">
        {show("arrivals") && (
          <ArrivalsLane
            bookings={arrivals}
            loading={loading.arrivals}
            isToday={isToday}
            submittingBookingId={submittingBookingId}
            onCheckIn={handleCheckIn}
            onLateReschedule={setLateRescheduleTarget}
            onTransfer={setTransferTarget}
          />
        )}
        {show("queue") && (
          <Lane id="lane-queue" title="2. Hàng chờ khám" meta={`${filteredQueue.length} người`}>
            <ReceptionistQueueBoard
              variant="lane"
              entries={filteredQueue}
              loading={loading.queue}
              onQueueChanged={fetchQueue}
              calledPatients={filteredCalled}
              signals={signals}
              acknowledgingSignalId={acknowledgingSignalId}
              onAcknowledgeSignal={handleAcknowledgeSignal}
            />
          </Lane>
        )}
        {show("payments") && (
          <PaymentsLane invoices={invoices} loading={loading.payments} inProgressCount={filteredCalled.length} onCollect={setPayingInvoice} />
        )}
        {stage === "inProgress" && (
          <ReadOnlyList id="lane-in-progress" title="Đang khám" rows={inProgressRows(filteredCalled)} emptyText="Không có ca đang khám" />
        )}
        {stage === "done" && (
          <ReadOnlyList
            id="lane-done"
            title="Hoàn tất"
            emptyText="Chưa có ca hoàn tất"
            rows={doneBookings.map(booking => ({
              key: booking.bookingId,
              primary: booking.patientName,
              secondary: `${booking.startTime.slice(0, 5)} · ${booking.serviceName}${booking.doctorName ? ` · ${formatDoctorName(booking.doctorName)}` : ""}`,
              badge: "Hoàn tất",
              badgeClass: "badge badge-success",
              // Ca không có đơn thì hiện dòng chữ thay cho nút in, ca chưa kiểm tra xong thì hiện trạng thái đang kiểm tra
              actionNote: NOTE_BY_STATUS[prescriptionStatus[booking.bookingId] ?? "checking"],
            }))}
            actionLabel="In đơn thuốc"
            onAction={async bookingId => {
              // Mở tab ngay khi bấm để trình duyệt không chặn sau lúc tải PDF.
              const printTab = window.open("", "_blank");
              try {
                const response = await getReceptionistPrescriptionPdf(bookingId);
                if (!printTab) {
                  toast.error("Trình duyệt đã chặn tab in đơn thuốc. Vui lòng cho phép cửa sổ bật lên rồi thử lại.");
                  return;
                }
                const url = URL.createObjectURL(response.data);
                printTab.location.href = url;
                window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
              } catch (error) {
                printTab?.close();
                const status = (error as { response?: { status?: number } })?.response?.status;
                toast.error(status === 404 ? "Ca này không kê đơn thuốc" : getErrorMessage(error, "Không thể tải đơn thuốc"));
              }
            }}
          />
        )}
      </div>

      {lateRescheduleTarget && (
        <LateRescheduleModal
          bookingId={lateRescheduleTarget.bookingId}
          onClose={() => setLateRescheduleTarget(null)}
          onSuccess={async () => { await Promise.all([fetchArrivals(), fetchQueue()]); }}
          onStale={async () => { await Promise.all([fetchArrivals(), fetchQueue()]); }}
        />
      )}
      {transferTarget && (
        <TransferDoctorModal
          bookingId={transferTarget.bookingId}
          patientName={transferTarget.patientName}
          currentDoctorName={transferTarget.doctorName ?? null}
          workDate={transferTarget.scheduledDate}
          onClose={() => setTransferTarget(null)}
          onSuccess={async () => { setTransferTarget(null); await fetchArrivals(); }}
        />
      )}
      {payingInvoice && (
        <PaymentDrawer invoice={payingInvoice} onClose={() => setPayingInvoice(null)} onChanged={async () => { await Promise.all([fetchPayments(), fetchArrivals()]); }} />
      )}
    </div>
  );
}
