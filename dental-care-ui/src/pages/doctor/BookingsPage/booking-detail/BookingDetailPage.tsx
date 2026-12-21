// Trang ca khám: thanh trên cùng (bệnh nhân, 4 bước, một nút chính) + phiếu khám, răng và phim, dịch vụ + cột hồ sơ
import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import { createIdempotencyKey } from "../../../../utils/idempotency";
import {
  getBookingDetail, acceptBooking, completeVisit, isOutOfOrderReasonRequired,
  type BookingDetailResponse,
} from "../../../../api/doctorBookingApi";
import { getMedicalRecordByBooking, type MedicalRecordResponse } from "../../../../api/medicalRecordApi";
import { classifyPendingInvoice, confirmInvoice, getDoctorInvoice, type InvoiceResponse } from "../../../../api/invoiceApi";
import { getServiceOrderByBooking, type ServiceOrderResponse } from "../../../../api/serviceOrderApi";
import { getDentalServices } from "../../../../api/dentalServiceApi";
import type { DentalServiceResponse } from "../../../../types/dentalService";
import { BOOKING_STATUS_LABEL, BOOKING_STATUS_BADGE } from "./bookingDetailConstants";
import { MedicalRecordSection } from "./MedicalRecordSection";
import { PrescriptionSection } from "./PrescriptionSection";
import { ServiceOrderSection, type CollectionFlowChoice } from "./ServiceOrderSection";
import { TreatmentPlanLinkSection } from "./TreatmentPlanLinkSection";
import { clinicalValuesOf, missingClinicalFields } from "./clinicalValues";
import PatientHistoryInline from "./PatientHistoryInline";
import ActivePlanSummary from "./ActivePlanSummary";
import XRayUploader from "../../../../components/dental/XRayUploader";
import XRayGallery from "../../../../components/dental/XRayGallery";
import type { ChartMode } from "../../../../components/dental/DentalChartEditor";
import type { XRayImageResponse } from "../../../../api/xrayApi";
import PostVisitActions from "./PostVisitActions";
import SectionLoadError from "../../../../components/ui/SectionLoadError";
import ConfirmModal from "../../../../components/shared/ConfirmModal";
import { getCommandErrorMessage, getErrorMessage } from "../../../../utils/errorUtils";
import { useSseStream } from "../../../../hooks/useSseStream";
import { runAfterEffect } from "../../../../hooks/useAutoLoad";
import NoServiceExitPanel from "./NoServiceExitPanel";
import { isExamFeeDraft, isExamFeeService } from "../../../../utils/examFee";

/* Accordion nhỏ dùng ở cột phải */
function SideAccordion({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-line rounded-xl overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        className="flex items-center justify-between w-full px-3 py-2.5 bg-surface-subtle hover:bg-surface-subtle transition-colors"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="text-xs font-medium text-muted uppercase tracking-wide">{title}</span>
        <span className="text-muted text-xs">{open ? "Thu gọn" : "Mở"}</span>
      </button>
      {open && <div className="p-3">{children}</div>}
    </div>
  );
}

const STEP_LABELS = ["Khám", "Dịch vụ và thanh toán", "Thủ thuật", "Hoàn thành"];
const todayLocal = () => new Date().toLocaleDateString("sv-SE");
const fmtDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("vi-VN");
const fmtTime = (t?: string | null) => (t ? t.slice(0, 5) : "");
const ageOf = (dob?: string | null) => {
  if (!dob) return null;
  const birth = new Date(`${dob}T00:00:00`);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  if (now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())) age -= 1;
  return age >= 0 ? age : null;
};

export default function BookingDetailPage() {
  const acceptKey = useRef<string | null>(null);
  const confirmKey = useRef<string | null>(null);
  const completeKey = useRef<string | null>(null);
  const classifyKey = useRef<string | null>(null);
  const { bookingId } = useParams<{ bookingId: string }>();
  const navigate = useNavigate();

  const [booking, setBooking]             = useState<BookingDetailResponse | null>(null);
  const [medicalRecord, setMedicalRecord] = useState<MedicalRecordResponse | null>(null);
  const [invoice, setInvoice]             = useState<InvoiceResponse | null>(null);
  const [serviceOrder, setServiceOrder]   = useState<ServiceOrderResponse | null>(null);
  const [services, setServices]           = useState<DentalServiceResponse[]>([]);
  const [loading, setLoading]             = useState(true);
  const [refreshingContent, setRefreshingContent] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg]           = useState<string | null>(null);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [servicesError, setServicesError] = useState<string | null>(null);
  const [newXRayImages, setNewXRayImages] = useState<XRayImageResponse[]>([]);
  const [legacyFlow, setLegacyFlow] = useState<"POST_EXAM" | "PRE_PROCEDURE" | "">("");
  const [flowChoice, setFlowChoice] = useState<CollectionFlowChoice | null>(null);
  const [showMissing, setShowMissing] = useState(false);
  const [confirmPre, setConfirmPre] = useState(false);
  const [xrayReason, setXrayReason] = useState("");
  const [xrayReasonError, setXrayReasonError] = useState(false);
  const xrayReasonRef = useRef<HTMLInputElement>(null);
  const recordRef = useRef<HTMLDivElement>(null);
  const requestVersion = useRef(0);
  const fullLoadVersion = useRef(0);

  const loadAll = useCallback(async (silent = false) => {
    if (!bookingId) return;
    // Mọi lượt đọc cùng dùng một số thứ tự để response cũ không ghi đè dữ liệu mới.
    const version = ++requestVersion.current;
    const fullVersion = ++fullLoadVersion.current;
    if (!silent) setLoading(true);
    setErrorMsg(null);
    try {
      const bookingRes = await getBookingDetail(bookingId);
      if (fullVersion !== fullLoadVersion.current) return;
      const b = bookingRes.data.data;
      if (version === requestVersion.current) setBooking(b);

      const hasClinical = b.bookingStatus >= 3;
      if (hasClinical) {
        const [recordResult, invoiceResult, orderResult, servicesResult] = await Promise.allSettled([
          getMedicalRecordByBooking(bookingId),
          getDoctorInvoice(bookingId),
          getServiceOrderByBooking(bookingId),
          getDentalServices({ size: 100, isActive: true }),
        ]);
        const missing = (err: unknown) => (err as { response?: { status?: number } }).response?.status === 404;
        if (fullVersion !== fullLoadVersion.current) return;
        if (recordResult.status === "fulfilled") {
          setMedicalRecord(recordResult.value.data.data);
          setRecordError(null);
        } else if (missing(recordResult.reason)) {
          setMedicalRecord(null);
          setRecordError(null);
        } else {
          setRecordError(getErrorMessage(recordResult.reason, "Không thể tải phiếu khám"));
        }
        if (version === requestVersion.current) {
          if (invoiceResult.status === "fulfilled") {
            setInvoice(invoiceResult.value.data.data);
          } else if (missing(invoiceResult.reason)) {
            setInvoice(null);
          }
        }
        if (orderResult.status === "fulfilled") {
          setServiceOrder(orderResult.value.data.data);
        } else if (missing(orderResult.reason)) {
          setServiceOrder(null);
        }
        if (version === requestVersion.current) setPaymentError(
          invoiceResult.status === "rejected" && !missing(invoiceResult.reason)
            ? getErrorMessage(invoiceResult.reason, "Không thể tải khoản thanh toán")
            : orderResult.status === "rejected" && !missing(orderResult.reason)
              ? getErrorMessage(orderResult.reason, "Không thể tải phiếu chỉ định")
              : null,
        );
        if (servicesResult.status === "fulfilled") {
          setServices(servicesResult.value.data.data.content);
          setServicesError(null);
        } else {
          setServicesError(getErrorMessage(servicesResult.reason, "Không thể tải danh mục dịch vụ"));
        }
      } else {
        setMedicalRecord(null); if (version === requestVersion.current) setInvoice(null); setServiceOrder(null); setServices([]);
        setRecordError(null); if (version === requestVersion.current) setPaymentError(null); setServicesError(null);
      }
    } catch (err) {
      if (fullVersion === fullLoadVersion.current) setErrorMsg(getErrorMessage(err, "Không tải được thông tin lịch khám. Vui lòng thử lại."));
    } finally {
      if (fullVersion === fullLoadVersion.current && !silent) setLoading(false);
    }
  }, [bookingId]);

  // SSE chỉ đọc lại Booking và Invoice; Invoice từ API quyết định trạng thái thanh toán.
  const refreshPayment = useCallback(async () => {
    if (!bookingId) return;
    const version = ++requestVersion.current;
    const [bookingResult, invoiceResult] = await Promise.allSettled([
      getBookingDetail(bookingId), getDoctorInvoice(bookingId),
    ]);
    if (version !== requestVersion.current) return;
    if (bookingResult.status === "fulfilled") {
      setBooking(bookingResult.value.data.data);
      setErrorMsg(null);
    }
    else setErrorMsg(getErrorMessage(bookingResult.reason, "Không thể cập nhật trạng thái ca khám"));
    if (invoiceResult.status === "fulfilled") {
      setInvoice(invoiceResult.value.data.data);
      setPaymentError(null);
    } else if ((invoiceResult.reason as { response?: { status?: number } }).response?.status === 404) {
      setInvoice(null);
      setPaymentError(null);
    } else {
      setPaymentError(getErrorMessage(invoiceResult.reason, "Không thể cập nhật khoản thanh toán"));
    }
  }, [bookingId]);

  useSseStream({
    onEvent: (event) => { if (event.type === "PAYMENT_COMPLETED" && event.bookingId === bookingId) void refreshPayment(); },
    onFirstOpen: () => { void refreshPayment(); },
    onReconnect: () => { void refreshPayment(); },
  });

  useEffect(() => {
    // Giữ tham chiếu ref trong effect; cleanup cố ý tăng giá trị mới nhất để bỏ kết quả request cũ
    const versions = [requestVersion, fullLoadVersion];
    const stop = runAfterEffect(() => { void loadAll(); });
    return () => { stop(); versions.forEach((version) => { version.current++; }); };
  }, [loadAll]);

  // Khoản thu đã chốt thì thời điểm thanh toán lấy theo Backend, còn nháp thì theo lựa chọn trên màn hình
  // Nháp chỉ có phí khám luôn thu sau khám, không cho đổi sang thu trước thủ thuật.
  const examFeeService = services.find(isExamFeeService) ?? null;
  const examFeeDraft = isExamFeeDraft(invoice, examFeeService);
  const flow: CollectionFlowChoice | null =
    invoice?.collectionFlow === "POST_EXAM" || invoice?.collectionFlow === "PRE_PROCEDURE"
      ? invoice.collectionFlow
      : examFeeDraft ? "POST_EXAM" : flowChoice;

  // Làm mới dữ liệu con nhưng giữ nguyên màn hình và vị trí cuộn hiện tại.
  const refreshContent = useCallback(async () => {
    setRefreshingContent(true);
    try { await loadAll(true); } finally { setRefreshingContent(false); }
  }, [loadAll]);

  // Chạy một lệnh có idempotency key; giữ key khi lỗi mạng để bấm lại không tạo thao tác trùng
  const runCommand = async (
    keyRef: React.MutableRefObject<string | null>,
    command: (key: string) => Promise<unknown>,
    failMessage: string,
  ): Promise<boolean> => {
    keyRef.current ??= createIdempotencyKey();
    try {
      await command(keyRef.current);
      keyRef.current = null;
      return true;
    } catch (err) {
      toast.error(getCommandErrorMessage(err, failMessage));
      if (getErrorMessage(err).includes("IDEMPOTENCY_KEY_REUSED")) keyRef.current = null;
      return false;
    }
  };

  const handleAccept = async () => {
    if (!bookingId || actionLoading) return;
    setActionLoading(true);
    const ok = await runCommand(acceptKey, async (key) => {
      try {
        await acceptBooking(bookingId, key);
      } catch (err) {
        if (!isOutOfOrderReasonRequired(getErrorMessage(err))) throw err;
        // Người này không đứng đầu hàng chờ: hỏi lý do rồi gửi lại cùng khóa
        const reason = window.prompt("Bệnh nhân này chưa đến lượt. Nhập lý do tiếp nhận sai thứ tự:")?.trim();
        if (!reason) throw new Error("Cần nhập lý do để tiếp nhận sai thứ tự.", { cause: err });
        await acceptBooking(bookingId, key, reason);
      }
    }, "Chưa tiếp nhận được. Vui lòng thử lại.");
    if (ok) toast.success("Đã tiếp nhận bệnh nhân.");
    await loadAll(true);
    setActionLoading(false);
  };

  // Chuyển quầy thanh toán trước thủ thuật: chốt khoản thu theo luồng PRE_PROCEDURE
  const handleSendPrePayment = async () => {
    if (!bookingId || actionLoading) return;
    setActionLoading(true);
    const ok = await runCommand(confirmKey, (key) => confirmInvoice(bookingId, "PRE_PROCEDURE", key),
      "Chưa chuyển được sang quầy. Vui lòng thử lại.");
    if (ok) toast.success("Đã chuyển quầy thanh toán.");
    setConfirmPre(false);
    await loadAll(true);
    setActionLoading(false);
  };

  // Hoàn thành ca: kiểm phiếu khám trước; thanh toán sau thủ thuật thì chốt khoản thu rồi hoàn thành trong một lần bấm
  const handleComplete = async () => {
    if (!bookingId || actionLoading || !booking) return;
    if (missingAny) {
      setShowMissing(true);
      toast.warning("Phiếu khám còn thiếu, vui lòng điền các ô được đánh dấu.");
      recordRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setActionLoading(true);
    let ok = true;
    if (invoice?.status === 0 && flow === "POST_EXAM") {
      ok = await runCommand(confirmKey, (key) => confirmInvoice(bookingId, "POST_EXAM", key),
        "Chưa chốt được dịch vụ. Vui lòng thử lại.");
    }
    if (ok) {
      ok = await runCommand(completeKey, (key) => completeVisit(bookingId, key), "Chưa hoàn thành được ca khám.");
      if (ok) {
        setShowMissing(false);
        toast.success("Đã hoàn thành ca khám.");
      }
    }
    await loadAll(true);
    setActionLoading(false);
  };

  // Khoản thu cũ chỉ được phân loại sau lựa chọn thủ công của bác sĩ phụ trách.
  const handleClassifyLegacy = async () => {
    if (!bookingId || !legacyFlow || actionLoading) return;
    setActionLoading(true);
    const ok = await runCommand(classifyKey, (key) => classifyPendingInvoice(bookingId, legacyFlow, key),
      "Không thể xác nhận thời điểm thanh toán");
    if (ok) toast.success("Đã xác nhận thời điểm thanh toán.");
    await loadAll(true);
    setActionLoading(false);
  };

  const recordValues = medicalRecord ? clinicalValuesOf(medicalRecord) : null;
  const missing = recordValues
    ? missingClinicalFields(recordValues)
    : { chiefComplaint: true, diagnosis: true, followUp: true };
  const missingAny = missing.chiefComplaint || missing.diagnosis || missing.followUp;
  const missingLabels = [
    missing.chiefComplaint && "lý do khám",
    missing.diagnosis && "chẩn đoán",
    missing.followUp && "hướng xử lý",
  ].filter((label): label is string => Boolean(label));

  // Đưa bác sĩ về phiếu khám và đánh dấu các ô còn thiếu
  const goToRecord = () => {
    setShowMissing(true);
    recordRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  if (loading) {
    return (
      <div className="p-8 space-y-4">
        {[1, 2, 3].map((i) => <div key={i} className="card animate-pulse h-24 bg-surface-subtle" />)}
      </div>
    );
  }

  if (!booking) {
    return <div className="p-8 space-y-4"><button type="button" className="btn btn-secondary" onClick={() => navigate(-1)}>Quay lại</button><SectionLoadError message={errorMsg ?? "Không tìm thấy lịch khám."} onRetry={() => loadAll()} /></div>;
  }

  const status = booking.bookingStatus;
  const isInProgress = status === 3;
  const isDone = status === 4;
  const atDesk = status === 7 && !booking.clinicalCompletedAt;
  const waitingPostPayment = status === 7 && Boolean(booking.clinicalCompletedAt);
  const clinicalDone = Boolean(booking.clinicalCompletedAt) || isDone;
  const showClinicalBlocks = status === 3 || status === 7 || isDone;
  const isToday = booking.scheduledDate === todayLocal();
  const canAccept = status === 2 && isToday;
  const paidPre = invoice?.collectionFlow === "PRE_PROCEDURE" && invoice.status === 2;
  const draftItems = invoice?.status === 0 ? invoice.items.length : 0;
  const hasChosenService = Boolean(invoice && invoice.status !== 3 && invoice.items.length > 0);
  const isBracesOrImplant = medicalRecord && (medicalRecord.serviceType === 1 || medicalRecord.serviceType === 2);
  const completedToday = (iso?: string | null) => Boolean(iso) && new Date(iso as string).toLocaleDateString("sv-SE") === todayLocal();
  const canAmendRecord = isDone && completedToday(booking.completedAt);
  // Sơ đồ răng và X-quang: sửa tự do khi chưa hoàn thành chuyên môn; trong ngày hoàn thành thì bổ sung có lý do
  const attachmentMode: ChartMode = !booking.clinicalCompletedAt && !isDone
    ? "edit"
    : completedToday(booking.clinicalCompletedAt ?? booking.completedAt) ? "amend" : "view";

  // Bước hiện tại trên thanh 4 bước
  const step = clinicalDone ? 4
    : paidPre || (isInProgress && (invoice?.status === 1 || (draftItems > 0 && flow === "POST_EXAM"))) ? 3
      : atDesk || medicalRecord ? 2 : 1;

  // Một nút chính duy nhất theo trạng thái
  type MainAction = { label: string; kind?: "accept" | "pre" | "complete"; disabled?: boolean; hint: string };
  const mainAction: MainAction | null = (() => {
    if (status === 2) {
      return canAccept
        ? { label: "Tiếp nhận", kind: "accept", hint: "Bấm khi bắt đầu làm với bệnh nhân này" }
        : { label: "Tiếp nhận", disabled: true, hint: `Chỉ tiếp nhận được vào ngày ${fmtDate(booking.scheduledDate)}` };
    }
    if (atDesk) return { label: "Đang chờ quầy", disabled: true, hint: "Chờ quầy xác nhận" };
    if (waitingPostPayment) return { label: "Đã hoàn thành", disabled: true, hint: "Chờ thanh toán tại quầy" };
    if (isDone) return null;
    if (!isInProgress) return null;
    if (paidPre || invoice?.status === 1) return { label: "Hoàn thành ca", kind: "complete", hint: paidPre ? "Đã thanh toán" : "Thanh toán sau thủ thuật" };
    if (invoice?.status === 0) {
      if (draftItems === 0) return { label: "Hoàn thành ca", disabled: true, hint: "Thêm dịch vụ ở bước 2" };
      if (!flow) return { label: "Hoàn thành ca", disabled: true, hint: "Chọn thời điểm thanh toán ở bước 2" };
      if (flow === "PRE_PROCEDURE") return { label: "Chuyển quầy thanh toán", kind: "pre", hint: "Thanh toán trước thủ thuật" };
      return { label: "Hoàn thành ca", kind: "complete", hint: "Thanh toán sau thủ thuật" };
    }
    if (serviceOrder?.status === 1) return { label: "Đang chờ quầy", disabled: true, hint: "Quầy đang lập hoá đơn" };
    return { label: "Hoàn thành ca", disabled: true, hint: "Thêm dịch vụ hoặc chọn cách cho bệnh nhân ra về ở bước 2" };
  })();

  // Danh sách điều kiện trước khi hoàn thành, khớp kiểm tra của Backend
  const noun = (ok: boolean, name: string) => ({ ok, label: `${ok ? "Đã có" : "Chưa có"} ${name}` });
  const checks = [
    noun(!missing.chiefComplaint, "lý do khám"),
    noun(!missing.diagnosis, "chẩn đoán"),
    noun(!missing.followUp, "hướng xử lý"),
    flow === "PRE_PROCEDURE"
      ? { ok: Boolean(paidPre), label: paidPre ? "Đã thanh toán" : "Chờ quầy xác nhận thanh toán" }
      : noun(draftItems > 0 || Boolean(invoice && invoice.status > 0), "dịch vụ"),
  ];

  const handleXRayUploaded = (img: XRayImageResponse) => setNewXRayImages((prev) => [...prev, img]);
  const askXrayReason = () => { setXrayReasonError(true); xrayReasonRef.current?.focus(); };
  const age = ageOf(booking.dateOfBirth);

  return (
    <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-5 space-y-5">

      {/* Thanh ca khám: bệnh nhân, cảnh báo, 4 bước và một nút chính, dính trên cùng khi cuộn */}
      <header className="card lg:sticky lg:top-0 z-20 space-y-3 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" className="btn btn-secondary" onClick={() => navigate(-1)}>Hàng đợi</button>
            <div className="min-w-0">
              <h1 className="text-lg font-medium text-ink leading-tight">
                {booking.patientName}
                <span className="ml-2 text-sm font-normal text-muted">
                  {age != null ? `${age} tuổi · ` : ""}{booking.patientCode}
                </span>
              </h1>
              <p className="text-xs text-muted mt-0.5">
                {fmtDate(booking.scheduledDate)} · {fmtTime(booking.startTime)} đến {fmtTime(booking.endTime)}
                {booking.roomName ? ` · ${booking.roomName}` : ""} · {booking.serviceName} · {booking.bookingCode}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {booking.allergyNote && <span className="badge badge-danger" title={booking.allergyNote}>Dị ứng: {booking.allergyNote}</span>}
            {booking.medicalHistory && <span className="badge badge-neutral" title={booking.medicalHistory}>{booking.medicalHistory}</span>}
            <span className={`badge ${BOOKING_STATUS_BADGE[status]}`}>{BOOKING_STATUS_LABEL[status]}</span>
          </div>
        </div>

        {showClinicalBlocks || status === 2 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <ol aria-label="Tiến trình ca khám" className="flex flex-wrap items-center gap-2">
              {STEP_LABELS.map((label, index) => {
                const n = index + 1;
                const done = n < step || (n === 4 && step === 4);
                const current = n === step && step !== 4;
                return (
                  <li
                    key={label}
                    aria-current={current ? "step" : undefined}
                    className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm ${current ? "bg-brand-soft font-medium text-brand" : done ? "text-ink" : "text-muted"}`}
                  >
                    <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${done || current ? "bg-brand-hover text-on-brand" : "border border-line"}`}>
                      {done ? <Check size={13} aria-hidden="true" /> : n}
                    </span>
                    {label}
                  </li>
                );
              })}
            </ol>
            {mainAction && (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs text-muted">{mainAction.hint}</span>
                <button type="button" className="btn btn-primary" disabled={actionLoading || mainAction.disabled}
                  onClick={() => {
                    if (mainAction.kind === "accept") void handleAccept();
                    else if (mainAction.kind === "pre") setConfirmPre(true);
                    else if (mainAction.kind === "complete") void handleComplete();
                  }}>
                  {actionLoading && !mainAction.disabled ? "Đang xử lý..." : mainAction.label}
                </button>
              </div>
            )}
          </div>
        ) : (
          <p className="border-t border-line pt-3 text-sm text-muted">Trạng thái: {BOOKING_STATUS_LABEL[status]}</p>
        )}
      </header>

      {errorMsg && (
        <SectionLoadError message={errorMsg} onRetry={refreshContent} loading={refreshingContent} hasStaleData />
      )}

      {booking.note && status === 2 && (
        <p className="rounded-xl border border-line bg-surface-subtle px-4 py-3 text-sm text-ink">
          Ghi chú khi đặt lịch: {booking.note}
        </p>
      )}

      {atDesk && (
        <div role="status" className="rounded-xl border border-warning/25 bg-warning-soft px-4 py-3 text-sm font-medium text-warning">
          Bệnh nhân đang ở quầy. Màn hình tự cập nhật khi quầy xác nhận.
        </div>
      )}
      {paidPre && !clinicalDone && (
        <div role="status" className="rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm font-medium text-success">
          Đã thanh toán. Có thể bắt đầu thủ thuật.
        </div>
      )}

      {status === 7 && invoice?.status === 1 && !invoice.collectionFlow && (
        <section className="card space-y-3">
          <p className="font-medium">Khoản thu cũ chưa chọn thời điểm thanh toán</p>
          <p className="text-sm text-muted">Bác sĩ phụ trách cần chọn trước khi quầy thu.</p>
          <label className="form-label" htmlFor="legacy-flow">Thời điểm thanh toán</label>
          <select id="legacy-flow" className="form-input" value={legacyFlow}
            onChange={(event) => { setLegacyFlow(event.target.value as typeof legacyFlow); classifyKey.current = null; }}>
            <option value="">Chọn thời điểm</option>
            <option value="POST_EXAM">Sau thủ thuật</option>
            <option value="PRE_PROCEDURE">Trước thủ thuật</option>
          </select>
          <button type="button" className="btn btn-primary" disabled={!legacyFlow || actionLoading}
            onClick={handleClassifyLegacy}>Xác nhận</button>
        </section>
      )}

      {(waitingPostPayment || isDone) && (
        <PostVisitActions bookingStatus={status} scheduledDate={booking.scheduledDate} />
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <div className="xl:col-span-2 space-y-5 min-w-0">
          {/* 1. Phiếu khám */}
          {showClinicalBlocks && recordError && <SectionLoadError message={recordError} onRetry={refreshContent} loading={refreshingContent} />}
          {showClinicalBlocks && !recordError && (
            <div ref={recordRef} className="scroll-mt-40">
              <MedicalRecordSection
                bookingId={booking.bookingId}
                medicalRecord={medicalRecord}
                readOnly={!isInProgress}
                canAmend={canAmendRecord}
                showMissing={showMissing}
                initialComplaint={booking.note}
                chartMode={attachmentMode}
                onChanged={refreshContent}
              />
            </div>
          )}

          {/* Phim X-quang */}
          {showClinicalBlocks && !recordError && medicalRecord && (
            <section className="card space-y-4" aria-labelledby="xray-title">
              <div>
                <h2 id="xray-title" className="text-base font-medium text-ink">Phim X-quang</h2>
                {attachmentMode !== "edit" && (
                  <p className="mt-0.5 text-xs text-muted">
                    {attachmentMode === "amend" ? "Ca đã hoàn thành, thêm hoặc xoá ảnh cần lý do." : "Hồ sơ đã khoá, chỉ xem."}
                  </p>
                )}
              </div>
              {attachmentMode === "amend" && (
                <div>
                  <label className="form-label" htmlFor="xray-reason">Lý do bổ sung <span className="text-danger">*</span></label>
                  <input
                    id="xray-reason"
                    ref={xrayReasonRef}
                    className={`form-input ${xrayReasonError ? "border-danger!" : ""}`}
                    value={xrayReason}
                    aria-invalid={xrayReasonError || undefined}
                    onChange={(e) => { setXrayReason(e.target.value); if (xrayReasonError) setXrayReasonError(false); }}
                    placeholder="Ví dụ: Bổ sung phim chụp lại sau thủ thuật"
                  />
                  {xrayReasonError && <p className="mt-1 text-xs text-danger">Nhập lý do trước khi thêm hoặc xoá ảnh.</p>}
                </div>
              )}
              {attachmentMode !== "view" && (
                <XRayUploader
                  medicalRecordId={medicalRecord.medicalRecordId}
                  onUploaded={handleXRayUploaded}
                  requireReason={attachmentMode === "amend"}
                  amendReason={xrayReason}
                  onReasonMissing={askXrayReason}
                />
              )}
              <XRayGallery
                medicalRecordId={medicalRecord.medicalRecordId}
                readonly={attachmentMode === "view"}
                newImages={newXRayImages}
                requireReason={attachmentMode === "amend"}
                amendReason={xrayReason}
                onReasonMissing={askXrayReason}
              />
            </section>
          )}

          {/* 2. Dịch vụ và thời điểm thanh toán */}
          {showClinicalBlocks && paymentError && <SectionLoadError message={paymentError} onRetry={refreshContent} loading={refreshingContent} />}
          {showClinicalBlocks && servicesError && <SectionLoadError message={servicesError} onRetry={refreshContent} loading={refreshingContent} />}
          {showClinicalBlocks && !recordError && !paymentError && !servicesError && (
            <ServiceOrderSection
              bookingId={booking.bookingId}
              booking={booking}
              medicalRecord={medicalRecord}
              serviceOrder={serviceOrder}
              invoice={invoice}
              services={services.filter((s) => !isExamFeeService(s))}
              isDone={isDone}
              canEdit={isInProgress}
              flow={flow}
              onFlowChange={(next) => { setFlowChoice(next); confirmKey.current = null; }}
              onChanged={refreshContent}
              examFeeDraft={examFeeDraft}
              exitPanel={isInProgress && (
                <NoServiceExitPanel
                  bookingId={booking.bookingId}
                  invoice={invoice}
                  serviceOrder={serviceOrder}
                  hasRecord={Boolean(medicalRecord)}
                  missingLabels={missingLabels}
                  examFeeService={examFeeService}
                  examFeeDraft={examFeeDraft}
                  onGoToRecord={goToRecord}
                  onChanged={refreshContent}
                />
              )}
            />
          )}

          {/* Đơn thuốc: khi đang khám chỉ hiện sau khi đã chọn dịch vụ hoặc phí khám ở bước 2 */}
          {showClinicalBlocks && !recordError && (!isInProgress || hasChosenService) && (
            <PrescriptionSection bookingId={booking.bookingId} bookingStatus={status} medicalRecord={medicalRecord} />
          )}

          {/* Kế hoạch niềng hoặc implant */}
          {showClinicalBlocks && isBracesOrImplant && (
            <TreatmentPlanLinkSection
              bookingId={booking.bookingId}
              patientProfileId={booking.patientProfileId}
            />
          )}
        </div>

        {/* Cột phải: điều kiện hoàn thành và hồ sơ */}
        <aside className="space-y-3 xl:sticky xl:top-40">
          {isInProgress && (
            <section className="card space-y-2" aria-labelledby="checks-title">
              <h2 id="checks-title" className="text-sm font-medium text-ink">Trước khi hoàn thành</h2>
              <ul className="space-y-1.5">
                {checks.map((c) => (
                  <li key={c.label} className={`flex items-center gap-2 text-sm ${c.ok ? "text-ink" : "text-danger"}`}>
                    <span aria-hidden="true" className={`flex h-5 w-5 items-center justify-center rounded-full text-xs ${c.ok ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}>
                      {c.ok ? <Check size={12} /> : "!"}
                    </span>
                    <span>{c.label}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(booking.allergyNote || booking.medicalHistory) && (
            <div className="card space-y-2">
              <div className="text-xs font-medium uppercase tracking-wide text-muted">Tiền sử sức khỏe</div>
              {booking.allergyNote && (
                <div className="bg-danger-soft border border-danger/25 rounded-xl px-3 py-2">
                  <div className="text-xs font-medium text-danger mb-0.5">Dị ứng</div>
                  <div className="text-sm text-danger">{booking.allergyNote}</div>
                </div>
              )}
              {booking.medicalHistory && (
                <div>
                  <div className="text-xs text-muted mb-0.5">Bệnh nền</div>
                  <div className="text-sm text-ink">{booking.medicalHistory}</div>
                </div>
              )}
            </div>
          )}

          <SideAccordion title="Lịch sử khám">
            {booking.patientId
              ? <PatientHistoryInline patientId={booking.patientId} />
              : <p className="text-xs text-muted">Không có thông tin bệnh nhân.</p>}
          </SideAccordion>

          {booking.patientProfileId && (
            <SideAccordion title="Kế hoạch điều trị">
              <ActivePlanSummary profileId={booking.patientProfileId} />
            </SideAccordion>
          )}
        </aside>
      </div>

      {confirmPre && createPortal(
        <ConfirmModal
          title="Chuyển quầy thanh toán"
          message="Dịch vụ sẽ được chốt và chuyển sang quầy. Sau bước này không thêm hoặc bỏ dịch vụ được nữa."
          confirmLabel="Chuyển quầy"
          submitting={actionLoading}
          onConfirm={handleSendPrePayment}
          onCancel={() => setConfirmPre(false)}
        />,
        document.body,
      )}
    </div>
  );
}
