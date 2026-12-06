import { useCallback, useState } from "react";
import { toast } from "sonner";
import { getPatientPrescription, getPatientPrescriptionPdf, type PrescriptionResponse } from "../../../api/prescriptionApi";
import { downloadPdfBlob } from "../../../utils/buildClinicPdf";
import { getErrorMessage } from "../../../utils/errorUtils";
import { formatDoctorName } from "../../../utils/formatUtils";
import useAutoLoad from "../../../hooks/useAutoLoad";

interface PrescriptionDetailsProps {
  bookingId: string;
  doctorName: string;
}

// Hiển thị các buổi uống đã được bác sĩ chọn theo thứ tự trong ngày.
const doseTimes = (item: PrescriptionResponse["items"][number]) => [
  item.morning && "Sáng",
  item.noon && "Trưa",
  item.afternoon && "Chiều",
  item.evening && "Tối",
].filter(Boolean).join(", ");

export default function PrescriptionDetails({ bookingId, doctorName }: PrescriptionDetailsProps) {
  const [prescription, setPrescription] = useState<PrescriptionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  // Đọc đơn của booking sau khi mở chi tiết lần khám.
  const loadPrescription = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getPatientPrescription(bookingId);
      setPrescription(response.data.data);
    } catch (cause) {
      setError(getErrorMessage(cause, "Không thể tải đơn thuốc"));
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useAutoLoad(loadPrescription);

  // Tải PDF do Backend tạo để nội dung khớp bản in tại quầy.
  const handleDownload = async () => {
    if (!prescription || downloading) return;
    setDownloading(true);
    try {
      const response = await getPatientPrescriptionPdf(bookingId);
      downloadPdfBlob(response.data, `don-thuoc-${prescription.bookingCode}.pdf`);
    } catch (cause) {
      toast.error(getErrorMessage(cause, "Không thể tải đơn thuốc PDF"));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section className="card space-y-3" aria-labelledby="prescription-title">
      <h2 id="prescription-title" className="text-sm font-medium text-ink">Đơn thuốc</h2>
      {loading ? (
        <div className="space-y-2 animate-pulse" aria-label="Đang tải đơn thuốc">
          <div className="h-4 w-2/3 rounded bg-surface-subtle" />
          <div className="h-4 w-1/2 rounded bg-surface-subtle" />
        </div>
      ) : error ? (
        <div className="space-y-2 text-sm">
          <p className="text-danger">{error}</p>
          <button type="button" className="btn btn-secondary" onClick={() => void loadPrescription()}>Thử tải lại đơn thuốc</button>
        </div>
      ) : prescription ? (
        <>
          <div className="grid gap-2 text-sm text-ink sm:grid-cols-2">
            <p><span className="text-muted">Số đơn: </span>{prescription.bookingCode}</p>
            <p><span className="text-muted">Ngày kê: </span>{new Date(prescription.createdAt).toLocaleDateString("vi-VN")}</p>
            <p><span className="text-muted">Bác sĩ: </span>{formatDoctorName(doctorName)}</p>
            <p><span className="text-muted">Chẩn đoán: </span>{prescription.diagnosis}</p>
          </div>
          <ol className="space-y-2">
            {prescription.items.map((item, index) => (
              <li key={item.prescriptionItemId} className="rounded-xl border border-line p-3 text-sm text-ink">
                <p className="font-medium text-ink">{index + 1}. {item.medicineName}</p>
                <p>Liều mỗi lần: {item.dosage}</p>
                <p>Buổi dùng: {doseTimes(item)}</p>
                <p>Số ngày: {item.days ?? "Không ghi"}</p>
                <p>Số lượng: {item.quantity || "Không ghi"}</p>
                <p>Ghi chú: {item.note || "Không có"}</p>
              </li>
            ))}
          </ol>
          <p className="text-sm text-ink"><span className="text-muted">Lời dặn: </span>{prescription.advice || "Không có"}</p>
          <button type="button" className="btn btn-secondary" onClick={() => void handleDownload()} disabled={downloading}>
            {downloading ? "Đang tải..." : "Tải đơn thuốc (PDF)"}
          </button>
        </>
      ) : (
        <p className="text-sm text-muted">Lần khám này không kê đơn thuốc</p>
      )}
    </section>
  );
}
