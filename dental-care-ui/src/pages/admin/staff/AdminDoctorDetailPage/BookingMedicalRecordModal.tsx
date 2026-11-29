// Modal xem phiếu khám của 1 booking — Admin xem từ tab lịch hẹn bác sĩ
import { X } from "lucide-react";
import type { BookingItem } from "../../../../types/booking";
import type { MedicalRecordResponse } from "../../../../api/medicalRecordApi";
import DialogA11y from "../../../../components/shared/DialogA11y";

function formatTime(t: string | null | undefined) {
  if (!t) return "—";
  return t.slice(0, 5);
}

function RecordRow({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div className="space-y-0.5">
      <p className="text-xs text-neutral-400">{label}</p>
      <p className="text-sm text-neutral-800 whitespace-pre-line">{value}</p>
    </div>
  );
}

interface Props {
  booking: BookingItem;
  medicalRecord: MedicalRecordResponse | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
}

export default function BookingMedicalRecordModal({
  booking,
  medicalRecord,
  loading,
  error,
  onClose,
}: Props) {
  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-xs">
      <DialogA11y onClose={onClose} />
      <div className="card w-full max-w-2xl max-h-[85vh] flex flex-col p-0 overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-neutral-100 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base font-medium text-neutral-800">
              Phiếu khám — {booking.patientName}
            </h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              {booking.bookingCode} · {booking.workDate} · {formatTime(booking.startTime)}
            </p>
          </div>
          <button className="btn btn-secondary p-1.5" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* Nội dung */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {loading && (
            <div className="space-y-3 animate-pulse">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-12 bg-neutral-100 rounded-lg" />
              ))}
            </div>
          )}

          {error && (
            <div className="text-center py-10 text-neutral-400 text-sm">{error}</div>
          )}

          {!loading && medicalRecord && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <RecordRow label="Bác sĩ" value={medicalRecord.doctorName} />
                <RecordRow label="Bệnh nhân" value={medicalRecord.patientName} />
                <RecordRow label="Mã bệnh nhân" value={medicalRecord.patientCode} />
                <RecordRow label="Vị trí răng" value={medicalRecord.toothPosition} />
                <RecordRow label="Chẩn đoán ban đầu" value={medicalRecord.initialDiagnosis} />
                <RecordRow label="Ngày tái khám" value={medicalRecord.reExaminationDate ?? null} />
              </div>

              {medicalRecord.entries && medicalRecord.entries.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-medium text-neutral-400 uppercase tracking-widest border-t border-neutral-100 pt-3">
                    Chi tiết khám ({medicalRecord.entries.length} lần)
                  </h3>
                  {medicalRecord.entries.map((entry, idx) => (
                    <div
                      key={entry.recordEntryId}
                      className="border border-neutral-100 rounded-xl p-4 space-y-3"
                    >
                      <p className="text-xs font-medium text-teal-600">
                        Lần {idx + 1} — {entry.visitDate}
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <RecordRow label="Lý do khám" value={entry.chiefComplaint} />
                        <RecordRow label="Kết quả thăm khám" value={entry.examinationNote} />
                        <RecordRow label="Ghi chú điều trị" value={entry.treatmentNote} />
                        <RecordRow label="Vật liệu sử dụng" value={entry.usedMaterials} />
                        {entry.procedureDetail && (
                          <RecordRow label="Chi tiết thủ thuật" value={entry.procedureDetail} />
                        )}
                        {entry.bracketType && (
                          <RecordRow label="Loại mắc cài" value={entry.bracketType} />
                        )}
                        {entry.adjustmentNote && (
                          <RecordRow label="Ghi chú niềng" value={entry.adjustmentNote} />
                        )}
                        {entry.implantBrand && (
                          <RecordRow
                            label="Nhãn implant"
                            value={`${entry.implantBrand} ${entry.implantSize ?? ""}`}
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
