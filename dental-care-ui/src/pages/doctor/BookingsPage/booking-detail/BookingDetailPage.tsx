// Trang chi tiết buổi khám — patient banner ngang + grid chart (2/3) + sidebar (1/3)
import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { createPortal } from "react-dom";
import { createIdempotencyKey } from "../../../../utils/idempotency";
import {
  getBookingDetail, acceptBooking, completeWithoutCharge, completeVisit,
  type NoChargeReason,
  type BookingDetailResponse,
} from "../../../../api/doctorBookingApi";
import { getMedicalRecordByBooking, type MedicalRecordResponse } from "../../../../api/medicalRecordApi";
import { classifyPendingInvoice, getDoctorInvoice, type InvoiceResponse } from "../../../../api/invoiceApi";
import { getServiceOrderByBooking, type ServiceOrderResponse } from "../../../../api/serviceOrderApi";
import { getDentalServices } from "../../../../api/dentalServiceApi";
import type { DentalServiceResponse } from "../../../../types/dentalService";
import {
  BOOKING_STATUS_LABEL, BOOKING_STATUS_BADGE, SERVICE_TYPE_LABEL,
} from "./bookingDetailConstants";
import { MedicalRecordSection } from "./MedicalRecordSection";
import { ServiceOrderSection } from "./ServiceOrderSection";
import { TreatmentPlanLinkSection } from "./TreatmentPlanLinkSection";
import PatientHistoryInline from "./PatientHistoryInline";
import ActivePlanSummary from "./ActivePlanSummary";
import XRayUploader from "../../../../components/dental/XRayUploader";
import XRayGallery from "../../../../components/dental/XRayGallery";
import type { XRayImageResponse } from "../../../../api/xrayApi";
import PostVisitActions from "./PostVisitActions";
import SectionLoadError from "../../../../components/ui/SectionLoadError";
import { getCommandErrorMessage, getErrorMessage } from "../../../../utils/errorUtils";
import { useSseStream } from "../../../../hooks/useSseStream";

/* Accordion nhỏ dùng ở sidebar phải */
function SideAccordion({
  title,
  defaultOpen = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-neutral-100 rounded-xl overflow-hidden">
      <button
        type="button"
        className="flex items-center justify-between w-full px-3 py-2.5 bg-neutral-50 hover:bg-neutral-100 transition-colors"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="text-xs font-medium text-neutral-600 uppercase tracking-wide">{title}</span>
        <span className="text-neutral-400 text-xs">{open ? "▲" : "▼"}</span>
      </button>
      {open && <div className="p-3">{children}</div>}
    </div>
  );
}

export default function BookingDetailPage() {
  const acceptKey = useRef<string | null>(null);
  const noChargeKey = useRef<string | null>(null);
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
  const [showNoChargeModal, setShowNoChargeModal] = useState(false);
  const [noChargeReason, setNoChargeReason] = useState<NoChargeReason | "">("");
  const [noChargeNote, setNoChargeNote] = useState("");
  const [legacyFlow, setLegacyFlow] = useState<"POST_EXAM" | "PRE_PROCEDURE" | "">("");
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
            ? getErrorMessage(invoiceResult.reason, "Không thể tải khoản thu")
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
      setPaymentError(getErrorMessage(invoiceResult.reason, "Không thể cập nhật khoản thu"));
    }
  }, [bookingId]);

  useSseStream({
    onEvent: (event) => { if (event.type === "PAYMENT_COMPLETED" && event.bookingId === bookingId) void refreshPayment(); },
    onFirstOpen: () => { void refreshPayment(); },
    onReconnect: () => { void refreshPayment(); },
  });

  useEffect(() => {
    void loadAll();
    return () => { requestVersion.current++; fullLoadVersion.current++; };
  }, [loadAll]);

  // Làm mới dữ liệu con nhưng giữ nguyên màn hình và vị trí cuộn hiện tại.
  const refreshContent = useCallback(async () => {
    setRefreshingContent(true);
    try { await loadAll(true); } finally { setRefreshingContent(false); }
  }, [loadAll]);

  const handleAccept = async () => {
    if (!bookingId || actionLoading) return;
    acceptKey.current ??= createIdempotencyKey();
    setActionLoading(true);
    try {
      await acceptBooking(bookingId, acceptKey.current);
      acceptKey.current = null;
      toast.success("Đã tiếp nhận bệnh nhân.");
      await loadAll(true);
    } catch (err) {
      toast.error(getCommandErrorMessage(err, "Tiếp nhận thất bại. Vui lòng thử lại."));
      if (getErrorMessage(err).includes("IDEMPOTENCY_KEY_REUSED")) acceptKey.current = null;
      await loadAll(true);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCompleteWithoutPayment = async () => {
    if (!bookingId || !noChargeReason || actionLoading) return;
    if (noChargeReason === "OTHER" && !noChargeNote.trim()) {
      toast.warning("Vui lòng nhập ghi chú cho lý do khác.");
      return;
    }
    noChargeKey.current ??= createIdempotencyKey();
    setActionLoading(true);
    try {
      await completeWithoutCharge(
        bookingId,
        { reason: noChargeReason, note: noChargeNote.trim() || undefined },
        noChargeKey.current,
      );
      noChargeKey.current = null;
      setShowNoChargeModal(false);
      toast.success("Đã hoàn tất ca không thu.");
      await loadAll(true);
    } catch (err) {
      toast.error(getCommandErrorMessage(err, "Không thể hoàn tất. Vui lòng kiểm tra phần tóm tắt hồ sơ chuyên môn."));
      if (getErrorMessage(err).includes("IDEMPOTENCY_KEY_REUSED")) noChargeKey.current = null;
      await loadAll(true);
    } finally {
      setActionLoading(false);
    }
  };

  // Hoàn thành chuyên môn qua command riêng, rồi tải lại nguồn trạng thái từ Backend.
  const handleCompleteVisit = async () => {
    if (!bookingId || actionLoading) return;
    completeKey.current ??= createIdempotencyKey();
    setActionLoading(true);
    try {
      await completeVisit(bookingId, completeKey.current);
      completeKey.current = null;
      toast.success("Đã hoàn thành chuyên môn ca khám.");
      await loadAll(true);
    } catch (error) {
      toast.error(getCommandErrorMessage(error, "Chưa thể hoàn thành ca khám"));
      if (getErrorMessage(error).includes("IDEMPOTENCY_KEY_REUSED")) completeKey.current = null;
      await loadAll(true);
    } finally { setActionLoading(false); }
  };

  // Invoice cũ chỉ được phân loại sau lựa chọn thủ công của bác sĩ phụ trách.
  const handleClassifyLegacy = async () => {
    if (!bookingId || !legacyFlow || actionLoading) return;
    classifyKey.current ??= createIdempotencyKey();
    setActionLoading(true);
    try {
      await classifyPendingInvoice(bookingId, legacyFlow, classifyKey.current);
      classifyKey.current = null;
      toast.success("Đã xác nhận luồng khoản thu.");
      await loadAll(true);
    } catch (error) {
      toast.error(getCommandErrorMessage(error, "Không thể xác nhận luồng khoản thu"));
      if (getErrorMessage(error).includes("IDEMPOTENCY_KEY_REUSED")) classifyKey.current = null;
      await loadAll(true);
    } finally { setActionLoading(false); }
  };

  if (loading) {
    return (
      <div className="p-8 space-y-4">
        {[1, 2, 3].map((i) => <div key={i} className="card animate-pulse h-24 bg-neutral-100" />)}
      </div>
    );
  }

  if (!booking) {
    return <div className="p-8 space-y-4"><button className="btn btn-secondary" onClick={() => navigate(-1)}>← Quay lại</button><SectionLoadError message={errorMsg ?? "Không tìm thấy lịch khám."} onRetry={() => loadAll()} /></div>;
  }

  const isInProgress     = booking.bookingStatus === 3;
  const isWaitingPayment = booking.bookingStatus === 7;
  const isDone           = booking.bookingStatus === 4;
  const isPrepaidWaitingProcedure = isInProgress && invoice?.collectionFlow === "PRE_PROCEDURE"
    && invoice.status === 2 && !booking.clinicalCompletedAt;
  const canCompleteVisit = !booking.clinicalCompletedAt && (
    (invoice?.collectionFlow === "POST_EXAM" && invoice.status === 1
      && (isInProgress || isWaitingPayment))
    || (invoice?.collectionFlow === "PRE_PROCEDURE" && invoice.status === 2 && isInProgress)
  );
  const showClinicalBlocks = isInProgress || isWaitingPayment || isDone;
  const hasChiefComplaint = Boolean(medicalRecord?.entries.some((entry) => entry.chiefComplaint?.trim()));
  const hasDiagnosis = Boolean(
    medicalRecord?.initialDiagnosis?.trim()
    || medicalRecord?.finalDiagnosis?.trim()
    || medicalRecord?.professionalConclusion?.trim(),
  );
  const hasTreatmentNote = Boolean(
    medicalRecord?.followUpNote?.trim()
    || medicalRecord?.entries.some((entry) => entry.treatmentNote?.trim()),
  );

  const isToday             = booking.scheduledDate === new Date().toLocaleDateString("sv-SE");
  const canAccept           = booking.bookingStatus === 2 && isToday;
  const pendingAcceptWrongDay = booking.bookingStatus === 2 && !isToday;
  const isBracesOrImplant   = medicalRecord && (medicalRecord.serviceType === 1 || medicalRecord.serviceType === 2);
  const canAmendToday = isDone && booking.completedAt != null
    && new Date(booking.completedAt).toLocaleDateString("sv-SE") === new Date().toLocaleDateString("sv-SE");

  const handleXRayUploaded = (img: XRayImageResponse) =>
    setNewXRayImages((prev) => [...prev, img]);

  const initials = booking.patientName?.charAt(0).toUpperCase() ?? "?";

  return (
    <div className="max-w-screen-2xl mx-auto px-6 py-5 space-y-5">

      {/* ── Thanh nav ──────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <button className="btn btn-secondary" onClick={() => navigate(-1)}>← Quay lại</button>
        <div className="flex items-center gap-3">
          <span className="text-xs text-neutral-400">#{booking.bookingCode}</span>
          <span className={`badge ${BOOKING_STATUS_BADGE[booking.bookingStatus]}`}>
            {BOOKING_STATUS_LABEL[booking.bookingStatus]}
          </span>
        </div>
      </div>

      {errorMsg && (
        <SectionLoadError message={errorMsg} onRetry={refreshContent} loading={refreshingContent} hasStaleData />
      )}

      {/* ── Patient banner ngang ───────────────────────────── */}
      <div className="card flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4">
        {/* Avatar + tên */}
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-dental-100 text-dental-700 font-bold text-base flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div>
            <div className="text-base font-semibold text-neutral-800 leading-tight">{booking.patientName}</div>
            <div className="text-xs text-neutral-400 mt-0.5">
              Mã BN: <span className="text-neutral-600">{booking.patientCode}</span>
            </div>
          </div>
        </div>

        {/* Thông tin nhanh hàng ngang */}
        <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-xs text-neutral-500">
          {booking.patientPhone && (
            <div>
              <div className="text-[10px] text-neutral-400 uppercase tracking-wide">SĐT</div>
              <div className="text-neutral-700 font-medium">{booking.patientPhone}</div>
            </div>
          )}
          <div>
            <div className="text-[10px] text-neutral-400 uppercase tracking-wide">Lịch khám</div>
            <div className="text-neutral-700 font-medium">
              {booking.scheduledDate} · {booking.startTime}–{booking.endTime}
              {booking.roomName ? ` · P.${booking.roomName}` : ""}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-neutral-400 uppercase tracking-wide">Dịch vụ</div>
            <div className="text-neutral-700 font-medium">
              {booking.serviceName}
              {booking.serviceType != null && (
                <span className="ml-1 text-neutral-400 font-normal">({SERVICE_TYPE_LABEL[booking.serviceType] ?? ""})</span>
              )}
            </div>
          </div>
          {booking.allergyNote && (
            <div>
              <div className="text-[10px] text-red-400 uppercase tracking-wide">Dị ứng</div>
              <div className="text-red-600 font-medium">{booking.allergyNote}</div>
            </div>
          )}
        </div>

        {/* Nút tiếp nhận (hiện ngay trên banner khi chưa khám) */}
        {canAccept && (
          <button className="btn btn-primary shrink-0" disabled={actionLoading} onClick={handleAccept}>
            Tiếp nhận
          </button>
        )}
      </div>

      {pendingAcceptWrongDay && (
        <div className="text-sm text-amber-600 bg-amber-50 border border-amber-100 rounded-xl px-4 py-2.5">
          Lịch khám không diễn ra hôm nay, chỉ có thể tiếp nhận vào đúng ngày ({booking.scheduledDate}).
        </div>
      )}

      {isPrepaidWaitingProcedure && (
        <div className="rounded-xl border border-dental-200 bg-dental-50 px-4 py-3 font-medium text-dental-800">
          Đã thanh toán, chờ thực hiện thủ thuật
        </div>
      )}

      {isWaitingPayment && invoice?.collectionFlow === "PRE_PROCEDURE" && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800">
          Bệnh nhân đang thu tiền trước thủ thuật. Ca khám sẽ trở lại sau khi quầy xác nhận.
        </div>
      )}

      {isWaitingPayment && invoice?.status === 1 && !invoice.collectionFlow && (
        <section className="card space-y-3">
          <p className="font-medium">Khoản thu cũ chưa có lựa chọn luồng</p>
          <p className="text-sm text-neutral-600">Bác sĩ phụ trách cần xác nhận trước khi quầy được thu tiền.</p>
          <select className="input" value={legacyFlow}
            onChange={(event) => { setLegacyFlow(event.target.value as typeof legacyFlow); classifyKey.current = null; }}>
            <option value="">Chọn luồng</option>
            <option value="POST_EXAM">Thu sau khám</option>
            <option value="PRE_PROCEDURE">Thu trước thủ thuật</option>
          </select>
          <button type="button" className="btn btn-primary" disabled={!legacyFlow || actionLoading}
            onClick={handleClassifyLegacy}>Xác nhận luồng</button>
        </section>
      )}

      {((isWaitingPayment && booking.clinicalCompletedAt && invoice?.status === 1) || isDone) && (
        <PostVisitActions bookingStatus={booking.bookingStatus} scheduledDate={booking.scheduledDate} />
      )}

      {/* ── Grid 2 cột: khu vực lâm sàng (2/3) + sidebar phải (1/3) ── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">

        {/* ── Cột trái — thao tác lâm sàng chính (2/3) ──── */}
        <div className="xl:col-span-2 space-y-5">

          {/* Trạng thái buổi khám nếu chưa in-progress */}
          {!canAccept && !pendingAcceptWrongDay && !showClinicalBlocks && (
            <section className="card">
              <div className="text-sm text-neutral-400">
                Trạng thái: <span className="text-neutral-700 font-medium">{BOOKING_STATUS_LABEL[booking.bookingStatus]}</span>
              </div>
            </section>
          )}

          {/* Phiếu khám */}
          {showClinicalBlocks && recordError && <SectionLoadError message={recordError} onRetry={refreshContent} loading={refreshingContent} />}
          {showClinicalBlocks && !recordError && (
            <MedicalRecordSection
              bookingId={booking.bookingId}
              medicalRecord={medicalRecord}
              isDone={isDone}
              readOnly={isWaitingPayment || isDone}
              canAmend={canAmendToday}
              onChanged={refreshContent}
              bookingServiceType={booking.serviceType}
            />
          )}

          {/* X-quang */}
          {showClinicalBlocks && !recordError && medicalRecord && (
            <section className="card space-y-4">
              <div className="text-xs font-semibold uppercase tracking-widest text-neutral-400">Phim X-quang</div>
              {isInProgress && (
                <XRayUploader
                  medicalRecordId={medicalRecord.medicalRecordId}
                  onUploaded={handleXRayUploaded}
                />
              )}
              <XRayGallery
                medicalRecordId={medicalRecord.medicalRecordId}
                readonly={isDone}
                newImages={newXRayImages}
              />
            </section>
          )}

          {/* Dịch vụ & thanh toán */}
          {showClinicalBlocks && paymentError && <SectionLoadError message={paymentError} onRetry={refreshContent} loading={refreshingContent} />}
          {showClinicalBlocks && servicesError && <SectionLoadError message={servicesError} onRetry={refreshContent} loading={refreshingContent} />}
          {showClinicalBlocks && !recordError && !paymentError && !servicesError && (
            <ServiceOrderSection
              bookingId={booking.bookingId}
              booking={booking}
              medicalRecord={medicalRecord}
              serviceOrder={serviceOrder}
              invoice={invoice}
              services={services}
              hasMedicalRecord={!!medicalRecord}
              isDone={isDone}
              onChanged={refreshContent}
            />
          )}

          {/* Kế hoạch niềng/implant */}
          {showClinicalBlocks && isBracesOrImplant && (
            <TreatmentPlanLinkSection
              bookingId={booking.bookingId}
              patientProfileId={booking.patientProfileId}
            />
          )}

          {/* Hoàn thành không thu tiền */}
          {canCompleteVisit && !recordError && !paymentError && (
            <section className="card space-y-2">
              <p className="text-sm text-neutral-600">Hoàn tất hồ sơ chuyên môn trước khi kết thúc ca khám.</p>
              <button type="button" className="btn btn-primary" disabled={actionLoading}
                onClick={handleCompleteVisit}>Hoàn thành ca khám</button>
            </section>
          )}

          {isInProgress && !invoice && serviceOrder?.status !== 1 && !recordError && !paymentError && (
            <section className="card space-y-2">
              <p className="text-sm text-neutral-500">
                Dùng khi buổi khám không phát sinh dịch vụ tính phí (khám sơ bộ, hẹn tái khám...).
              </p>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={actionLoading}
                onClick={() => {
                  noChargeKey.current = null;
                  setShowNoChargeModal(true);
                }}
              >
                Hoàn tất không thu
              </button>
            </section>
          )}
        </div>

        {/* ── Sidebar phải (1/3) — hồ sơ & lịch sử ───────── */}
        <div className="space-y-3 xl:sticky xl:top-6">

          {/* Tiền sử sức khỏe — hiện ngay nếu có, quan trọng với bác sĩ */}
          {(booking.allergyNote || booking.medicalHistory) && (
            <div className="card space-y-2">
              <div className="text-xs font-semibold uppercase tracking-widest text-neutral-400 mb-1">
                Tiền sử sức khỏe
              </div>
              {booking.allergyNote && (
                <div className="bg-red-50 border border-red-100 rounded-xl px-3 py-2">
                  <div className="text-[10px] font-semibold text-red-400 uppercase tracking-wide mb-0.5">Dị ứng ⚠</div>
                  <div className="text-xs text-red-700">{booking.allergyNote}</div>
                </div>
              )}
              {booking.medicalHistory && (
                <div>
                  <div className="text-[10px] text-neutral-400 uppercase tracking-wide mb-0.5">Bệnh nền</div>
                  <div className="text-xs text-neutral-700">{booking.medicalHistory}</div>
                </div>
              )}
            </div>
          )}

          {/* Lịch sử khám — accordion thu gọn */}
          <SideAccordion title="Lịch sử khám" defaultOpen={false}>
            {booking.patientId
              ? <PatientHistoryInline patientId={booking.patientId} />
              : <p className="text-xs text-neutral-400">Không có thông tin bệnh nhân.</p>
            }
          </SideAccordion>

          {/* Kế hoạch điều trị */}
          {booking.patientProfileId && (
            <SideAccordion title="Kế hoạch điều trị" defaultOpen={false}>
              <ActivePlanSummary profileId={booking.patientProfileId} />
            </SideAccordion>
          )}
        </div>

      </div>
      {showNoChargeModal && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-neutral-900/50 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="no-charge-title" className="card w-full max-w-lg space-y-4 p-5">
            <div>
              <h2 id="no-charge-title" className="text-lg font-semibold text-neutral-900">Hoàn tất ca không thu</h2>
              <p className="mt-1 text-sm text-neutral-500">Ca khám sẽ chuyển sang hoàn thành và không tạo hóa đơn rỗng.</p>
            </div>
            <div className="rounded-xl bg-neutral-50 p-3 text-sm">
              <p className="font-medium text-neutral-700">Tóm tắt điều kiện hồ sơ</p>
              <p className={hasChiefComplaint ? "mt-2 text-emerald-700" : "mt-2 text-red-600"}>{hasChiefComplaint ? "✓" : "✕"} Có lý do khám</p>
              <p className={hasDiagnosis ? "mt-1 text-emerald-700" : "mt-1 text-red-600"}>{hasDiagnosis ? "✓" : "✕"} Có chẩn đoán hoặc kết luận chuyên môn</p>
              <p className={hasTreatmentNote ? "mt-1 text-emerald-700" : "mt-1 text-red-600"}>{hasTreatmentNote ? "✓" : "✕"} Có ghi chú điều trị hoặc theo dõi</p>
            </div>
            <label className="block text-sm font-medium text-neutral-700">
              Lý do <span className="text-red-500">*</span>
              <select className="input mt-1 w-full" value={noChargeReason} onChange={(event) => setNoChargeReason(event.target.value as NoChargeReason | "")}>
                <option value="">Chọn lý do</option>
                <option value="CONSULTATION_ONLY">Chỉ tư vấn</option>
                <option value="NO_TREATMENT_NEEDED">Không cần điều trị</option>
                <option value="FOLLOW_UP_ONLY">Chỉ tái khám</option>
                <option value="PATIENT_DECLINED">Bệnh nhân từ chối điều trị</option>
                <option value="INCLUDED_IN_PLAN">Đã bao gồm trong kế hoạch</option>
                <option value="OTHER">Lý do khác</option>
              </select>
            </label>
            {noChargeReason === "OTHER" && (
              <label className="block text-sm font-medium text-neutral-700">
                Ghi chú <span className="text-red-500">*</span>
                <textarea className="input mt-1 min-h-24 w-full" value={noChargeNote} onChange={(event) => setNoChargeNote(event.target.value)} />
              </label>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-secondary" disabled={actionLoading} onClick={() => setShowNoChargeModal(false)}>Hủy</button>
              <button type="button" className="btn btn-primary" disabled={actionLoading || !noChargeReason || !hasChiefComplaint || !hasDiagnosis || !hasTreatmentNote} onClick={handleCompleteWithoutPayment}>
                {actionLoading ? "Đang hoàn tất..." : "Xác nhận hoàn tất"}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
