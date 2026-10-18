// Trang chi tiết buổi khám — layout 2 cột: cột trái hồ sơ bệnh nhân (sticky), cột phải thao tác lâm sàng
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

export default function BookingDetailPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const navigate = useNavigate();

  const [booking, setBooking]           = useState<BookingDetailResponse | null>(null);
  const [medicalRecord, setMedicalRecord] = useState<MedicalRecordResponse | null>(null);
  const [invoice, setInvoice]           = useState<InvoiceResponse | null>(null);
  const [serviceOrder, setServiceOrder] = useState<ServiceOrderResponse | null>(null);
  const [services, setServices]         = useState<DentalServiceResponse[]>([]);
  const [loading, setLoading]           = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg]         = useState<string | null>(null);

  // Tải toàn bộ dữ liệu: thông tin lịch khám, phiếu khám, hóa đơn, danh sách dịch vụ
  const loadAll = useCallback(async () => {
    if (!bookingId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const bookingRes = await getBookingDetail(bookingId);
      setBooking(bookingRes.data.data);

      // Các API phụ không chặn nhau — lỗi từng cái không làm gãy trang
      try { setMedicalRecord((await getMedicalRecordByBooking(bookingId)).data.data); }
      catch { setMedicalRecord(null); }

      try { setInvoice((await getDoctorInvoice(bookingId)).data.data); }
      catch { setInvoice(null); }

      try { setServiceOrder((await getServiceOrderByBooking(bookingId)).data.data); }
      catch { setServiceOrder(null); }

      try { setServices((await getDentalServices({ size: 200, isActive: true })).data.data.content); }
      catch { setServices([]); }
    } catch {
      setErrorMsg("Không tải được thông tin lịch khám. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => { loadAll(); }, [loadAll]);

  // Tiếp nhận bệnh nhân: chuyển booking sang trạng thái IN_PROGRESS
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

  // Hoàn thành không thu tiền — dùng khi buổi khám không phát sinh dịch vụ tính phí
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

  const isToday = booking.scheduledDate === new Date().toLocaleDateString("sv-SE");
  const canAccept = (booking.bookingStatus === 1 || booking.bookingStatus === 2) && isToday;
  const pendingAcceptWrongDay = (booking.bookingStatus === 1 || booking.bookingStatus === 2) && !isToday;

  const isBracesOrImplant = medicalRecord && (medicalRecord.serviceType === 1 || medicalRecord.serviceType === 2);

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-4">
      {/* Thanh điều hướng */}
      <div className="flex items-center justify-between">
        <button className="btn btn-secondary" onClick={() => navigate(-1)}>Quay lại</button>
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

      {/* Layout 2 cột */}
      <div className="flex gap-5 items-start">

        {/* Cột trái — sticky, chứa hồ sơ bệnh nhân */}
        <aside className="w-72 shrink-0 sticky top-6 space-y-4">
          {/* Thẻ tóm tắt hồ sơ */}
          <section className="card space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-dental-100 flex items-center justify-center text-dental-700 font-medium text-base shrink-0">
                {booking.patientName?.charAt(0) ?? "?"}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium text-neutral-800 truncate">{booking.patientName}</div>
                <div className="text-xs text-neutral-400">{booking.patientPhone ?? "Chưa có SĐT"}</div>
              </div>
            </div>
            <div className="text-xs text-neutral-500 space-y-0.5">
              <div>Mã BN: <span className="text-neutral-700">{booking.patientCode}</span></div>
              <div>
                Lịch khám: <span className="text-neutral-700">
                  {booking.scheduledDate} · {booking.startTime}–{booking.endTime}
                  {booking.roomName ? ` · Phòng ${booking.roomName}` : ""}
                </span>
              </div>
              <div>
                Dịch vụ: <span className="text-neutral-700">{booking.serviceName}</span>
                {booking.serviceType != null && (
                  <span className="ml-1 text-neutral-400">({SERVICE_TYPE_LABEL[booking.serviceType] ?? ""})</span>
                )}
              </div>
            </div>
          </section>

          {/* Tiền sử bệnh và dị ứng */}
          {(booking.allergyNote || booking.medicalHistory) && (
            <section className="card space-y-2">
              <div className="text-xs font-medium text-neutral-600 uppercase tracking-wide">Tiền sử sức khỏe</div>
              {booking.allergyNote && (
                <div className="bg-red-50 border border-red-100 rounded-xl px-3 py-2">
                  <div className="text-xs font-medium text-red-500 mb-0.5">Dị ứng</div>
                  <div className="text-xs text-red-700">{booking.allergyNote}</div>
                </div>
              )}
              {booking.medicalHistory && (
                <div>
                  <div className="text-xs text-neutral-400 mb-0.5">Bệnh nền</div>
                  <div className="text-xs text-neutral-700">{booking.medicalHistory}</div>
                </div>
              )}
            </section>
          )}

          {/* Lịch sử khám accordion */}
          <section className="card space-y-2">
            <div className="text-xs font-medium text-neutral-600 uppercase tracking-wide">Lịch sử khám</div>
            {booking.patientId
              ? <PatientHistoryInline patientId={booking.patientId} />
              : <p className="text-xs text-neutral-400">Không có thông tin bệnh nhân.</p>
            }
          </section>

          {/* Kế hoạch điều trị đang theo dõi */}
          {booking.patientProfileId && (
            <section className="card space-y-2">
              <div className="text-xs font-medium text-neutral-600 uppercase tracking-wide">Kế hoạch điều trị</div>
              <ActivePlanSummary profileId={booking.patientProfileId} />
            </section>
          )}
        </aside>

        {/* Cột phải — các section thao tác lâm sàng */}
        <div className="flex-1 min-w-0 space-y-4">
          <section className="card space-y-4">
            <div className="border-b border-neutral-100 pb-3">
              <div className="text-xs font-medium uppercase tracking-widest text-neutral-400 mb-1">
                Phòng khám Nha khoa Andy Smile Dental
              </div>
              <h2 className="text-base font-medium text-neutral-800">Buổi khám #{booking.bookingCode}</h2>
            </div>
            {canAccept && (
              <button className="btn btn-primary" disabled={actionLoading} onClick={handleAccept}>
                Tiếp nhận bệnh nhân
              </button>
            )}
            {pendingAcceptWrongDay && (
              <div className="text-sm text-amber-600 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                Lịch khám không diễn ra hôm nay, chỉ có thể tiếp nhận vào đúng ngày ({booking.scheduledDate}).
              </div>
            )}
            {!canAccept && !pendingAcceptWrongDay && (
              <div className="text-sm text-neutral-400">
                Trạng thái: <span className="text-neutral-700 font-medium">{BOOKING_STATUS_LABEL[booking.bookingStatus]}</span>
              </div>
            )}
          </section>

          {showClinicalBlocks && (
            <MedicalRecordSection
              bookingId={booking.bookingId} medicalRecord={medicalRecord}
              isDone={isDone} onChanged={loadAll}
            />
          )}

          {showClinicalBlocks && (
            <ServiceOrderSection
              bookingId={booking.bookingId} booking={booking}
              medicalRecord={medicalRecord} serviceOrder={serviceOrder}
              invoice={invoice} services={services}
              hasMedicalRecord={!!medicalRecord} isDone={isDone} onChanged={loadAll}
            />
          )}

          {showClinicalBlocks && isBracesOrImplant && (
            <TreatmentPlanLinkSection
              bookingId={booking.bookingId} patientProfileId={booking.patientProfileId}
            />
          )}

          {isInProgress && (
            <section className="card space-y-2">
              <p className="text-sm text-neutral-500">
                Dùng khi buổi khám không cần tính tiền (khám sơ bộ, hẹn tái khám, không phát sinh dịch vụ).
              </p>
              <button className="btn btn-secondary" disabled={actionLoading} onClick={handleCompleteWithoutPayment}>
                Hoàn thành khám (không thu tiền)
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
