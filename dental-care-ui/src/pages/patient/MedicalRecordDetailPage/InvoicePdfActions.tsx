import { useState } from "react";
import { toast } from "sonner";
import { getPatientInvoice } from "../../../api/invoiceApi";
import { getMyBookings } from "../../../api/bookingPublicApi";
import {
  buildClinicPdf,
  openPdfInNewTab,
  downloadPdfBlob,
} from "../../../utils/buildClinicPdf";
import type {
  MedicalRecordResponse,
} from "../../../api/medicalRecordApi";
import type { BookingDetailResponse } from "../../../api/doctorBookingApi";

// Nút xem và tải PDF hóa đơn dành cho bệnh nhân tự tra cứu
// Lấy invoice + booking rồi gọi buildClinicPdf giống luồng bác sĩ
export default function InvoicePdfActions({
  bookingId,
  record,
}: {
  bookingId: string;
  record: MedicalRecordResponse;
}) {
  const [viewing, setViewing] = useState(false);
  const [downloading, setDownloading] = useState(false);

  // Dựng PDF từ invoice và booking tương ứng
  const buildPdf = async () => {
    const invRes = await getPatientInvoice(bookingId);
    const invoice = invRes.data.data;

    // Patient không có endpoint GET /patient/bookings/:id riêng,
    // nên duyệt từng trang booking DONE (status=4) để tìm đúng bookingId
    let bookingRaw;
    for (let page = 0; ; page++) {
      const res = (await getMyBookings({ status: 4, page, size: 100 })).data.data;
      bookingRaw = res.content.find((b) => b.bookingId === bookingId);
      if (bookingRaw || res.last) break;
    }
    if (!bookingRaw) throw new Error("Không tìm thấy booking");

    // Ép kiểu sang BookingDetailResponse để truyền vào buildClinicPdf.
    // dateOfBirth và patientGender không có trong BookingResponse,
    // bỏ trống vì PDF phía bệnh nhân chỉ cần patientName, phone, bookingCode.
    const bookingForPdf: BookingDetailResponse = {
      bookingId: bookingRaw.bookingId,
      bookingCode: bookingRaw.bookingCode,
      bookingStatus: bookingRaw.bookingStatus,
      bookingType: bookingRaw.bookingType,
      paymentStatus: bookingRaw.paymentStatus,
      paymentMethod: bookingRaw.paymentMethod ?? null,
      note: bookingRaw.note ?? null,
      cancelReason: bookingRaw.cancelReason ?? null,
      bookedAt: bookingRaw.bookedAt,
      checkedInAt: bookingRaw.checkedInAt ?? null,
      inProgressAt: null,
      completedAt: bookingRaw.completedAt ?? null,
      cancelledAt: bookingRaw.cancelledAt ?? null,
      doctorScheduleId: bookingRaw.doctorScheduleId,
      scheduledDate: bookingRaw.workDate as unknown as string,
      startTime: bookingRaw.startTime as unknown as string,
      endTime: bookingRaw.endTime as unknown as string,
      serviceName: bookingRaw.serviceName,
      roomName: bookingRaw.roomName ?? null,
      doctorId: bookingRaw.doctorStaffId ?? "",
      doctorName: bookingRaw.doctorName ?? "",
      patientProfileId: bookingRaw.patientProfileId,
      patientId: "",
      patientCode: "",
      patientName: bookingRaw.patientName,
      patientPhone: null,
      allergyNote: null,
      medicalHistory: null,
      dateOfBirth: undefined,
      patientGender: undefined,
    } as unknown as BookingDetailResponse;

    return buildClinicPdf(bookingForPdf, record, invoice);
  };

  const handleView = async () => {
    setViewing(true);
    try {
      const blob = await buildPdf();
      openPdfInNewTab(blob);
    } catch {
      toast.error("Không thể tải phiếu hóa đơn. Có thể chưa có hóa đơn.");
    } finally {
      setViewing(false);
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const blob = await buildPdf();
      downloadPdfBlob(blob, `phieu-kham-${record.bookingCode}.pdf`);
      toast.success("Đã tải tệp hóa đơn.");
    } catch {
      toast.error("Tải phiếu hóa đơn thất bại.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="card space-y-3">
      <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
        <span className="text-sm font-medium text-neutral-800">
          Hóa đơn dịch vụ
        </span>
      </div>
      <p className="text-xs text-neutral-500">
        Xem phiếu hóa đơn gồm phiếu khám lâm sàng và bảng chi phí dịch vụ của buổi khám này.
      </p>
      <div className="flex gap-2">
        <button
          className="btn btn-secondary"
          disabled={viewing || downloading}
          onClick={handleView}
        >
          {viewing ? "Đang tải..." : "📄 Xem phiếu hóa đơn"}
        </button>
        <button
          className="btn btn-secondary"
          disabled={downloading || viewing}
          onClick={handleDownload}
        >
          {downloading ? "Đang tải xuống..." : "⬇️ Tải xuống"}
        </button>
      </div>
    </div>
  );
}
