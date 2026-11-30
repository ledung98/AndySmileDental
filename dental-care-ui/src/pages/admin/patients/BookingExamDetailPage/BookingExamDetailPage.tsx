// Trang chi tiết booking + ca khám — dùng chung cho Admin và Lễ tân, gọi endpoint khác nhau theo basePath
import { useState, useCallback } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import axiosInstance from "../../../../api/axios";
import type { ApiResponse } from "../../../../types/common";
import type { AdminBookingItem } from "../../../../api/patientApi";
import { getAdminMedicalRecordByBooking, getReceptionistMedicalRecordByBooking } from "../../../../api/medicalRecordApi";
import type { MedicalRecordResponse } from "../../../../api/medicalRecordApi";
import { getInvoiceByBookingIdForAdmin, getInvoiceByBookingIdForReceptionist } from "../../../../api/cashierApi";
import type { InvoiceResponse } from "../../../../api/invoiceApi";
import { getErrorMessage } from "../../../../utils/errorUtils";
import BookingExamTimeline from "./BookingExamTimeline";
import BookingExamMedicalRecord from "./BookingExamMedicalRecord";
import BookingExamInvoice from "./BookingExamInvoice";
import useAutoLoad from "../../../../hooks/useAutoLoad";

const BOOKING_STATUS_BADGE: Record<number, string> = {
  0: "badge badge-warning",
  1: "badge badge-success",
  2: "badge badge-success",
  3: "badge badge-warning",
  4: "badge badge-success",
  5: "badge badge-danger",
  6: "badge badge-danger",
  7: "badge badge-warning",
};

function formatDate(val: string | null | undefined): string {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d.getTime())) return val;
  return d.toLocaleDateString("vi-VN");
}

function formatTime(val: string | null | undefined): string {
  if (!val) return "";
  return val.slice(0, 5);
}

// Component chính — tải thông tin booking, phiếu khám, hóa đơn theo bookingId
// Dùng chung cho Admin và Lễ tân, basePath tự suy từ pathname để gọi đúng endpoint theo role
export default function BookingExamDetailPage() {
  const { patientId, bookingId } = useParams<{ patientId: string; bookingId: string }>();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // Xác định basePath theo role: /admin hoặc /receptionist
  const basePath = pathname.startsWith("/receptionist") ? "/receptionist" : "/admin";
  const isReceptionist = basePath === "/receptionist";

  const [booking, setBooking] = useState<AdminBookingItem | null>(null);
  const [record, setRecord] = useState<MedicalRecordResponse | null>(null);
  const [invoice, setInvoice] = useState<InvoiceResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!bookingId) return;
    setLoading(true);
    try {
      // Tải thông tin booking: lễ tân dùng endpoint riêng để tránh 403
      const bookingEndpoint = isReceptionist
        ? `/receptionist/patient-management/bookings/${bookingId}`
        : `/admin/bookings/${bookingId}`;
      const bookingRes = await axiosInstance.get<ApiResponse<AdminBookingItem>>(bookingEndpoint);
      setBooking(bookingRes.data.data);

      // Thử tải phiếu khám, bỏ qua nếu chưa có (404)
      try {
        const recordFn = isReceptionist ? getReceptionistMedicalRecordByBooking : getAdminMedicalRecordByBooking;
        const recordRes = await recordFn(bookingId);
        setRecord(recordRes.data.data);
      } catch {
        setRecord(null);
      }

      // Thử tải hóa đơn, bỏ qua nếu chưa có (404)
      try {
        const invoiceFn = isReceptionist ? getInvoiceByBookingIdForReceptionist : getInvoiceByBookingIdForAdmin;
        const invoiceRes = await invoiceFn(bookingId);
        setInvoice(invoiceRes.data.data);
      } catch {
        setInvoice(null);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tải thông tin ca khám"));
    } finally {
      setLoading(false);
    }
  }, [bookingId, isReceptionist]);

  useAutoLoad(loadData);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-6 bg-neutral-100 rounded w-48" />
        <div className="card p-6 space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-4 bg-neutral-100 rounded w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="text-center py-20 text-neutral-400 text-sm">
        Không tìm thấy thông tin ca khám
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fadeIn">
      <div className="flex items-center gap-3">
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => navigate(`${basePath}/patients/${patientId}`)}
        >
          <ArrowLeft size={16} /> Quay lại bệnh nhân
        </button>
      </div>

      <div className="space-y-1">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-xl font-medium text-neutral-800 font-mono">{booking.bookingCode}</h1>
          <span className={BOOKING_STATUS_BADGE[booking.bookingStatus] ?? "badge"}>
            {booking.bookingStatusLabel}
          </span>
        </div>
        <p className="text-sm text-neutral-400">
          {formatDate(booking.workDate)}
          {booking.startTime ? ` — ${formatTime(booking.startTime)} đến ${formatTime(booking.endTime)}` : ""}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="card p-4 space-y-2 text-sm">
          <p className="text-xs text-neutral-400 uppercase tracking-wide font-medium">Bệnh nhân</p>
          <p className="font-medium text-neutral-800">{booking.patientName}</p>
        </div>
        <div className="card p-4 space-y-2 text-sm">
          <p className="text-xs text-neutral-400 uppercase tracking-wide font-medium">Bác sĩ</p>
          <p className="font-medium text-neutral-800">{booking.doctorName ?? "—"}</p>
        </div>
        <div className="card p-4 space-y-2 text-sm">
          <p className="text-xs text-neutral-400 uppercase tracking-wide font-medium">Dịch vụ</p>
          <p className="font-medium text-neutral-800">{booking.serviceName ?? "—"}</p>
        </div>
      </div>

      <BookingExamTimeline booking={booking} />

      {record ? (
        <BookingExamMedicalRecord record={record} />
      ) : (
        <div className="card p-5 text-sm text-neutral-400">
          Chưa có phiếu khám cho ca này
        </div>
      )}

      {invoice ? (
        <BookingExamInvoice invoice={invoice} />
      ) : (
        <div className="card p-5 text-sm text-neutral-400">
          Chưa phát sinh hóa đơn
        </div>
      )}
    </div>
  );
}
