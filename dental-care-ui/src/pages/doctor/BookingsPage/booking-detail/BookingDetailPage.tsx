// Trang chi tiết buổi khám — patient banner ngang + grid chart (2/3) + sidebar (1/3)
import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  getBookingDetail, acceptBooking, completeBooking,
  type BookingDetailResponse,
} from "../../../../api/doctorBookingApi";
import { getMedicalRecordByBooking, type MedicalRecordResponse } from "../../../../api/medicalRecordApi";
import { getDoctorInvoice, type InvoiceResponse } from "../../../../api/invoiceApi";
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
import DentalChartEditor from "../../../../components/dental/DentalChartEditor";
import type { XRayImageResponse } from "../../../../api/xrayApi";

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
  const { bookingId } = useParams<{ bookingId: string }>();
  const navigate = useNavigate();

  const [booking, setBooking]             = useState<BookingDetailResponse | null>(null);
  const [medicalRecord, setMedicalRecord] = useState<MedicalRecordResponse | null>(null);
  const [invoice, setInvoice]             = useState<InvoiceResponse | null>(null);
  const [serviceOrder, setServiceOrder]   = useState<ServiceOrderResponse | null>(null);
  const [services, setServices]           = useState<DentalServiceResponse[]>([]);
  const [loading, setLoading]             = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg]           = useState<string | null>(null);
  const [newXRayImages, setNewXRayImages] = useState<XRayImageResponse[]>([]);

  const loadAll = useCallback(async () => {
    if (!bookingId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const bookingRes = await getBookingDetail(bookingId);
      const b = bookingRes.data.data;
      setBooking(b);

      const hasClinical = b.bookingStatus >= 3;
      if (hasClinical) {
        try { setMedicalRecord((await getMedicalRecordByBooking(bookingId)).data.data); } catch { setMedicalRecord(null); }
        try { setInvoice((await getDoctorInvoice(bookingId)).data.data); } catch { setInvoice(null); }
        try { setServiceOrder((await getServiceOrderByBooking(bookingId)).data.data); } catch { setServiceOrder(null); }
        try { setServices((await getDentalServices({ size: 200, isActive: true })).data.data.content); } catch { setServices([]); }
      } else {
        setMedicalRecord(null); setInvoice(null); setServiceOrder(null); setServices([]);
      }
    } catch {
      setErrorMsg("Không tải được thông tin lịch khám. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const handleAccept = async () => {
    if (!bookingId) return;
    setActionLoading(true);
    try {
      await acceptBooking(bookingId);
      toast.success("Đã tiếp nhận bệnh nhân.");
      await loadAll();
    } catch {
      toast.error("Tiếp nhận thất bại. Vui lòng thử lại.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCompleteWithoutPayment = async () => {
    if (!bookingId) return;
    setActionLoading(true);
    try {
      await completeBooking(bookingId, false);
      toast.success("Hoàn thành khám thành công.");
      await loadAll();
    } catch {
      toast.warning("Booking chưa có phiếu khám đầy đủ hoặc có cảnh báo khác.", {
        description: "Bạn có chắc muốn hoàn thành khám mà không tính tiền?",
        action: {
          label: "Vẫn hoàn thành",
          onClick: async () => {
            try { await completeBooking(bookingId, true); toast.success("Hoàn thành khám thành công."); await loadAll(); }
            catch { toast.error("Hoàn thành khám thất bại. Vui lòng thử lại."); }
          },
        },
      });
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 space-y-4">
        {[1, 2, 3].map((i) => <div key={i} className="card animate-pulse h-24 bg-neutral-100" />)}
      </div>
    );
  }

  if (!booking) {
    return <div className="p-8 text-neutral-500 text-center">Không tìm thấy lịch khám.</div>;
  }

  const isInProgress     = booking.bookingStatus === 3;
  const isWaitingPayment = booking.bookingStatus === 7;
  const isDone           = booking.bookingStatus === 4;
  const showClinicalBlocks = isInProgress || isWaitingPayment || isDone;

  const isToday             = booking.scheduledDate === new Date().toLocaleDateString("sv-SE");
  const canAccept           = (booking.bookingStatus === 1 || booking.bookingStatus === 2) && isToday;
  const pendingAcceptWrongDay = (booking.bookingStatus === 1 || booking.bookingStatus === 2) && !isToday;
  const isBracesOrImplant   = medicalRecord && (medicalRecord.serviceType === 1 || medicalRecord.serviceType === 2);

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
        <div className="card border border-red-200 text-red-600 text-sm">{errorMsg}</div>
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
          {showClinicalBlocks && (
            <MedicalRecordSection
              bookingId={booking.bookingId}
              medicalRecord={medicalRecord}
              isDone={isDone}
              onChanged={loadAll}
              bookingServiceType={booking.serviceType}
            />
          )}

          {/* Sơ đồ răng — to, chiếm hết chiều rộng */}
          {showClinicalBlocks && medicalRecord && !isDone && (
            <section className="card space-y-4">
              <div className="text-xs font-semibold uppercase tracking-widest text-neutral-400">Sơ đồ răng</div>
              <DentalChartEditor medicalRecordId={medicalRecord.medicalRecordId} />
            </section>
          )}

          {/* X-quang */}
          {showClinicalBlocks && medicalRecord && (
            <section className="card space-y-4">
              <div className="text-xs font-semibold uppercase tracking-widest text-neutral-400">Phim X-quang</div>
              {!isDone && (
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
          {showClinicalBlocks && (
            <ServiceOrderSection
              bookingId={booking.bookingId}
              booking={booking}
              medicalRecord={medicalRecord}
              serviceOrder={serviceOrder}
              invoice={invoice}
              services={services}
              hasMedicalRecord={!!medicalRecord}
              isDone={isDone}
              onChanged={loadAll}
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
          {isInProgress && (
            <section className="card space-y-2">
              <p className="text-sm text-neutral-500">
                Dùng khi buổi khám không phát sinh dịch vụ tính phí (khám sơ bộ, hẹn tái khám...).
              </p>
              <button
                className="btn btn-secondary"
                disabled={actionLoading}
                onClick={handleCompleteWithoutPayment}
              >
                Hoàn thành khám (không thu tiền)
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
    </div>
  );
}
