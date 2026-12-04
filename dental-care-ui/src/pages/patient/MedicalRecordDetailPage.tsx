// Component hiển thị chi tiết hồ sơ bệnh án của bệnh nhân.
import { useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, FileText } from "lucide-react";
import { getMedicalRecordByBookingForPatient } from "../../api/medicalRecordApi";
import type { MedicalRecordResponse } from "../../api/medicalRecordApi";
import { getErrorMessage } from "../../utils/errorUtils";
import { formatDoctorName } from "../../utils/formatUtils";
import EntryDetailFields from "./MedicalRecordDetailPage/EntryDetailFields";
import InvoicePdfActions from "./MedicalRecordDetailPage/InvoicePdfActions";
import PrescriptionDetails from "./MedicalRecordDetailPage/PrescriptionDetails";
import XRayGallery from "../../components/dental/XRayGallery";
import DentalChartViewer from "../../components/dental/DentalChartViewer";
import useAutoLoad from "../../hooks/useAutoLoad";

// Nhãn loại dịch vụ: 0=SINGLE, 1=BRACES, 2=IMPLANT, 3=CONSULTATION
const SERVICE_TYPE_LABEL: Record<number, string> = {
  0: "Dịch vụ đơn lẻ",
  1: "Niềng răng",
  2: "Cấy ghép Implant",
  3: "Khám tư vấn",
};

const fmtDate = (iso: string | null): string => {
  if (!iso) return "—";
  return new Date(iso + "T00:00:00").toLocaleDateString("vi-VN");
};

const fmtDateTime = (iso: string | null): string => {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("vi-VN");
};

// Bệnh nhân xem chi tiết phiếu khám — chỉ đọc, khả dụng sau khi booking DONE
export default function MedicalRecordDetailPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const navigate = useNavigate();
  const [record, setRecord] = useState<MedicalRecordResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchRecord = useCallback(async () => {
    if (!bookingId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await getMedicalRecordByBookingForPatient(bookingId);
      setRecord(res.data.data);
    } catch (err) {
      const msg = getErrorMessage(err, "Không thể tải phiếu khám");
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useAutoLoad(fetchRecord);

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-3xl">
      <button
        className="btn btn-secondary text-sm"
        onClick={() => navigate("/patient/medical-history")}
      >
        <ArrowLeft size={14} className="mr-1" />
        Quay lại lịch sử khám
      </button>

      {loading && (
        <div className="card animate-pulse space-y-3">
          <div className="h-5 bg-neutral-100 rounded w-1/3" />
          <div className="h-4 bg-neutral-100 rounded w-full" />
          <div className="h-4 bg-neutral-100 rounded w-2/3" />
        </div>
      )}

      {!loading && errorMsg && (
        <div className="card text-center py-12 text-sm text-neutral-400">
          <FileText size={32} className="mx-auto mb-2 opacity-30" />
          {errorMsg}
        </div>
      )}

      {!loading && record && (
        <>
          <div className="card space-y-2">
            <h1 className="page-title">Phiếu khám — {record.bookingCode}</h1>
            <p className="page-subtitle">
              {SERVICE_TYPE_LABEL[record.serviceType] ?? "—"} ·{" "}
              {formatDoctorName(record.doctorName)}
            </p>
            {record.editedAfterDone && (
              <span className="badge badge-warning">
                Đã chỉnh sửa sau khám
                {record.lastEditedAt
                  ? ` — ${fmtDateTime(record.lastEditedAt)}`
                  : ""}
              </span>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm pt-2">
              <p>
                <span className="text-neutral-400">Chẩn đoán ban đầu: </span>
                {record.initialDiagnosis ?? "—"}
              </p>
              <p>
                <span className="text-neutral-400">Vị trí răng (FDI): </span>
                {record.toothPosition ?? "—"}
              </p>
              <p>
                <span className="text-neutral-400">Ngày hẹn tái khám: </span>
                {fmtDate(record.reExaminationDate)}
              </p>
              <p>
                <span className="text-neutral-400">Ngày tạo phiếu: </span>
                {fmtDateTime(record.createdAt)}
              </p>
            </div>
          </div>

          <InvoicePdfActions bookingId={bookingId!} record={record} />
          <PrescriptionDetails bookingId={bookingId!} doctorName={record.doctorName} />

          {/* Hình ảnh X-quang (readonly) */}
          <div className="card space-y-3">
            <h2 className="text-sm font-medium text-neutral-700">Phim X-quang</h2>
            <XRayGallery
              medicalRecordId={record.medicalRecordId}
              readonly
              role="patient"
            />
          </div>

          {/* Sơ đồ răng (readonly) */}
          <div className="card space-y-3">
            <h2 className="text-sm font-medium text-neutral-700">Sơ đồ răng</h2>
            <DentalChartViewer medicalRecordId={record.medicalRecordId} />
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-medium text-neutral-700">
              Chi tiết các buổi khám ({record.entries.length})
            </h2>

            {record.entries.length === 0 && (
              <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-8 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-neutral-100 mx-auto flex items-center justify-center">
                  <FileText size={20} className="text-neutral-400" />
                </div>
                <p className="text-sm text-neutral-400">Chưa có chi tiết khám nào được ghi nhận</p>
              </div>
            )}

            {record.entries.map((entry) => (
              <div key={entry.recordEntryId} className="card space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-neutral-700">
                    Buổi {entry.entryOrder} — {fmtDate(entry.visitDate)}
                  </span>
                </div>
                <div className="text-sm space-y-1 text-neutral-600">
                  {entry.chiefComplaint && (
                    <p>
                      <span className="text-neutral-400">Lý do khám: </span>
                      {entry.chiefComplaint}
                    </p>
                  )}
                  {entry.examinationNote && (
                    <p>
                      <span className="text-neutral-400">Ghi chú khám: </span>
                      {entry.examinationNote}
                    </p>
                  )}
                  {entry.treatmentNote && (
                    <p>
                      <span className="text-neutral-400">Điều trị: </span>
                      {entry.treatmentNote}
                    </p>
                  )}
                  {entry.usedMaterials && (
                    <p>
                      <span className="text-neutral-400">Vật liệu sử dụng: </span>
                      {entry.usedMaterials}
                    </p>
                  )}
                  <EntryDetailFields
                    entry={entry}
                    serviceType={record.serviceType}
                  />
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
