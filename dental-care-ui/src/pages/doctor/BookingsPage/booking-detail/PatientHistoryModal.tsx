import { useEffect, useState } from "react";
import {
  getDoctorPatientHistory,
  type MedicalRecordResponse,
} from "../../../../api/medicalRecordApi";
import { SERVICE_TYPE_LABEL } from "./bookingDetailConstants";
import { formatDoctorName } from "../../../../utils/formatUtils";
import DialogA11y from "../../../../components/shared/DialogA11y";

// Modal lịch sử khám bệnh nhân — chỉ đọc, bất kỳ bác sĩ nào xem được
export function PatientHistoryModal({
  patientId,
  patientName,
  onClose,
}: {
  patientId: string;
  patientName: string;
  onClose: () => void;
}) {
  const [history, setHistory] = useState<MedicalRecordResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    getDoctorPatientHistory(patientId)
      .then((res) => setHistory(res.data.data))
      .catch(() => setHistory([]))
      .finally(() => setLoading(false));
  }, [patientId]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <DialogA11y onClose={onClose} />
      <div className="bg-surface-raised rounded-2xl shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-line">
          <div>
            <h2 className="text-base font-medium text-ink">
              Lịch sử khám — {patientName}
            </h2>
            <p className="text-xs text-muted mt-0.5">Chỉ xem, không chỉnh sửa</p>
          </div>
          <button
            className="text-muted hover:text-ink text-xl leading-none"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-5 py-4 space-y-3">
          {loading && (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 animate-pulse bg-surface-subtle rounded-xl" />
              ))}
            </div>
          )}
          {!loading && history.length === 0 && (
            <div className="text-center py-10 text-sm text-muted">
              Bệnh nhân chưa có lịch sử khám nào trong hệ thống.
            </div>
          )}
          {!loading && history.map((rec) => (
            <div key={rec.medicalRecordId} className="border border-line rounded-xl overflow-hidden">
              <button
                className="w-full flex items-start justify-between px-4 py-3 text-left bg-surface-subtle hover:bg-surface-subtle transition-colors"
                onClick={() => setExpanded(expanded === rec.medicalRecordId ? null : rec.medicalRecordId)}
              >
                <div>
                  <div className="text-xs font-medium text-ink">
                    #{rec.bookingCode} · {SERVICE_TYPE_LABEL[rec.serviceType] ?? rec.serviceType}
                  </div>
                  <div className="text-xs text-muted mt-0.5">
                    {formatDoctorName(rec.doctorName)} · {rec.entries.length} lần khám
                    {rec.reExaminationDate ? ` · Tái khám: ${rec.reExaminationDate}` : ""}
                  </div>
                </div>
                <span className="text-muted text-base mt-0.5">
                  {expanded === rec.medicalRecordId ? "−" : "+"}
                </span>
              </button>
              {expanded === rec.medicalRecordId && (
                <div className="px-4 py-3 bg-surface-raised text-xs space-y-2 text-ink">
                  {rec.initialDiagnosis && (
                    <p><span className="text-muted">Chẩn đoán: </span>{rec.initialDiagnosis}</p>
                  )}
                  {rec.toothPosition && (
                    <p><span className="text-muted">Vị trí răng (FDI): </span>{rec.toothPosition}</p>
                  )}
                  {rec.entries.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <div className="text-xs font-medium text-muted uppercase tracking-wider">
                        Chi tiết các lần khám
                      </div>
                      {rec.entries.map((entry) => (
                        <div key={entry.recordEntryId} className="border-l-2 border-line pl-3 py-1 space-y-0.5">
                          <div className="font-medium text-ink">
                            Lần {entry.entryOrder} — {entry.visitDate}
                          </div>
                          {entry.chiefComplaint && <p className="text-muted">{entry.chiefComplaint}</p>}
                          {entry.treatmentNote && <p className="text-muted">{entry.treatmentNote}</p>}
                          {entry.usedMaterials && (
                            <p><span className="text-muted">Vật liệu: </span>{entry.usedMaterials}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="px-5 py-3 border-t border-line flex justify-end">
          <button className="btn btn-secondary" onClick={onClose}>Đóng</button>
        </div>
      </div>
    </div>
  );
}
