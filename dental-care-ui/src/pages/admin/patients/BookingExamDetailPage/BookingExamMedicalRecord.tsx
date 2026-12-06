// Phiếu khám: chẩn đoán, lý do đến khám, ghi chú từ entry đầu tiên của record
import type { MedicalRecordResponse } from "../../../../api/medicalRecordApi";

const SERVICE_TYPE_LABEL: Record<number, string> = {
  0: "Điều trị đơn lẻ",
  1: "Niềng răng",
  2: "Implant",
  3: "Tư vấn",
};

interface Props {
  record: MedicalRecordResponse;
}

export default function BookingExamMedicalRecord({ record }: Props) {
  const firstEntry = record.entries?.[0];

  return (
    <div className="card p-5 space-y-4">
      <h3 className="font-medium text-ink text-sm">Phiếu khám</h3>
      <dl className="space-y-3 text-sm">
        <div className="flex gap-2">
          <dt className="w-40 text-muted shrink-0">Mã phiếu</dt>
          <dd className="font-mono text-xs text-muted">{record.medicalRecordId}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="w-40 text-muted shrink-0">Loại điều trị</dt>
          <dd className="font-medium text-ink">{SERVICE_TYPE_LABEL[record.serviceType] ?? "—"}</dd>
        </div>
        {record.initialDiagnosis && (
          <div className="flex gap-2">
            <dt className="w-40 text-muted shrink-0">Chẩn đoán ban đầu</dt>
            <dd className="text-ink">{record.initialDiagnosis}</dd>
          </div>
        )}
        {record.toothPosition && (
          <div className="flex gap-2">
            <dt className="w-40 text-muted shrink-0">Vị trí răng</dt>
            <dd className="text-ink">{record.toothPosition}</dd>
          </div>
        )}
      </dl>
      {firstEntry && (
        <div className="pt-3 border-t border-line space-y-3 text-sm">
          <p className="font-medium text-muted text-xs uppercase tracking-wide">Chi tiết lần khám</p>
          {firstEntry.chiefComplaint && (
            <div>
              <p className="text-muted mb-0.5">Lý do đến khám</p>
              <p className="text-ink">{firstEntry.chiefComplaint}</p>
            </div>
          )}
          {firstEntry.examinationNote && (
            <div>
              <p className="text-muted mb-0.5">Tình trạng khám</p>
              <p className="text-ink">{firstEntry.examinationNote}</p>
            </div>
          )}
          {firstEntry.treatmentNote && (
            <div>
              <p className="text-muted mb-0.5">Nội dung điều trị</p>
              <p className="text-ink">{firstEntry.treatmentNote}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
