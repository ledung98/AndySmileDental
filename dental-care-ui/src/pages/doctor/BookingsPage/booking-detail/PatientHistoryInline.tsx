// Accordion lịch sử khám của bệnh nhân — hiển thị inline trong cột trái BookingDetailPage
import { useEffect, useState } from "react";
import { getDoctorPatientHistory, type MedicalRecordResponse } from "../../../../api/medicalRecordApi";
import { SERVICE_TYPE_LABEL } from "./bookingDetailConstants";
import { formatDoctorName } from "../../../../utils/formatUtils";

interface PatientHistoryInlineProps {
  patientId: string;
}

export default function PatientHistoryInline({ patientId }: PatientHistoryInlineProps) {
  const [history, setHistory] = useState<MedicalRecordResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    getDoctorPatientHistory(patientId)
      .then((res) => setHistory(res.data.data))
      .catch(() => setHistory([]))
      .finally(() => setLoading(false));
  }, [patientId]);

  if (loading) {
    return (
      <div className="space-y-1.5">
        {[1, 2].map((i) => (
          <div key={i} className="h-10 animate-pulse bg-surface-subtle rounded-xl" />
        ))}
      </div>
    );
  }

  if (history.length === 0) {
    return <p className="text-xs text-muted">Chưa có lịch sử khám nào trong hệ thống.</p>;
  }

  return (
    <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
      {history.map((rec) => (
        <div key={rec.medicalRecordId} className="border border-line rounded-xl overflow-hidden">
          <button
            className="w-full flex items-start justify-between px-3 py-2 text-left hover:bg-surface-subtle transition-colors"
            onClick={() => setExpanded(expanded === rec.medicalRecordId ? null : rec.medicalRecordId)}
          >
            <div>
              <div className="text-xs font-medium text-ink">
                #{rec.bookingCode} · {SERVICE_TYPE_LABEL[rec.serviceType] ?? ""}
              </div>
              <div className="text-xs text-muted mt-0.5">{formatDoctorName(rec.doctorName)}</div>
            </div>
            <span className="text-muted text-sm mt-0.5">
              {expanded === rec.medicalRecordId ? "−" : "+"}
            </span>
          </button>
          {expanded === rec.medicalRecordId && (
            <div className="px-3 pb-3 pt-1 border-t border-line text-xs space-y-1.5 text-ink">
              {rec.initialDiagnosis && (
                <p><span className="text-muted">Chẩn đoán: </span>{rec.initialDiagnosis}</p>
              )}
              {rec.toothPosition && (
                <p><span className="text-muted">Răng FDI: </span>{rec.toothPosition}</p>
              )}
              {rec.entries.map((entry) => (
                <div key={entry.recordEntryId} className="border-l-2 border-line pl-2 py-0.5 space-y-0.5">
                  <div className="font-medium text-muted">
                    Lần {entry.entryOrder} — {entry.visitDate}
                  </div>
                  {entry.chiefComplaint && <p className="text-muted">{entry.chiefComplaint}</p>}
                  {entry.treatmentNote && <p>{entry.treatmentNote}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
