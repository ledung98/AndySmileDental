import { useId, useState } from "react";
import {
  amendMedicalRecord,
  addRecordEntry,
  updateMedicalRecord,
  updateRecordEntry,
  type MedicalRecordResponse,
} from "../../../../api/medicalRecordApi";
import { toast } from "sonner";
import { getCommandErrorMessage } from "../../../../utils/errorUtils";
import { ClinicalFields, missingClinicalFields, type ClinicalValues } from "./ClinicalFields";

interface Props {
  medicalRecord: MedicalRecordResponse;
  editable: boolean;
  amendable: boolean;
  /* Bác sĩ đã bấm Hoàn thành mà còn thiếu: mở form và tô đỏ ô thiếu */
  showMissing?: boolean;
  onChanged: () => Promise<void>;
}

// Lấy giá trị form từ phiếu khám; hướng xử lý lưu một nơi là followUpNote, dữ liệu cũ đọc thêm từ lần khám
export function clinicalValuesOf(record: MedicalRecordResponse): ClinicalValues {
  const entry = record.entries[0];
  return {
    chiefComplaint: entry?.chiefComplaint ?? "",
    diagnosis: record.initialDiagnosis ?? "",
    followUp: record.followUpNote ?? entry?.treatmentNote ?? "",
    finalDiagnosis: record.finalDiagnosis ?? "",
    examinationNote: entry?.examinationNote ?? "",
    usedMaterials: entry?.usedMaterials ?? "",
    reExaminationDate: record.reExaminationDate ?? "",
  };
}

const fmtDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("vi-VN");

// Hiển thị và chỉnh sửa phiếu khám: sửa khi ca đang khám, bổ sung có lý do trong ngày hoàn thành
export function MedicalRecordInfo({ medicalRecord, editable, amendable, showMissing = false, onChanged }: Props) {
  const reasonId = useId();
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [amending, setAmending] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState(false);
  const [values, setValues] = useState<ClinicalValues>(() => clinicalValuesOf(medicalRecord));
  const entry = medicalRecord.entries[0];

  const missing = missingClinicalFields(clinicalValuesOf(medicalRecord));
  const hasMissing = missing.chiefComplaint || missing.diagnosis || missing.followUp;
  // Bấm Hoàn thành mà còn thiếu thì mở form ngay để bác sĩ điền tại chỗ
  const isEditing = editable && (editing || (showMissing && hasMissing));

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateMedicalRecord(medicalRecord.medicalRecordId, {
        initialDiagnosis: values.diagnosis.trim() || undefined,
        finalDiagnosis: values.finalDiagnosis.trim() || undefined,
        followUpNote: values.followUp.trim() || undefined,
        reExaminationDate: values.reExaminationDate || undefined,
      });
      const entryPayload = {
        chiefComplaint: values.chiefComplaint.trim() || undefined,
        examinationNote: values.examinationNote.trim() || undefined,
        usedMaterials: values.usedMaterials.trim() || undefined,
      };
      if (entry) await updateRecordEntry(entry.recordEntryId, entryPayload);
      else if (entryPayload.chiefComplaint || entryPayload.examinationNote || entryPayload.usedMaterials) {
        await addRecordEntry(medicalRecord.medicalRecordId, entryPayload);
      }
      toast.success("Đã lưu phiếu khám.");
      setEditing(false);
      await onChanged();
    } catch (error) {
      toast.error(getCommandErrorMessage(error, "Chưa lưu đủ phiếu khám, vui lòng thử lại."));
      await onChanged();
    } finally {
      setSaving(false);
    }
  };

  const handleAmend = async () => {
    if (!reason.trim()) {
      setReasonError(true);
      return;
    }
    setSaving(true);
    try {
      await amendMedicalRecord(medicalRecord.medicalRecordId, {
        initialDiagnosis: values.diagnosis.trim() || undefined,
        finalDiagnosis: values.finalDiagnosis.trim() || undefined,
        followUpNote: values.followUp.trim() || undefined,
        reExaminationDate: values.reExaminationDate || undefined,
        reason: reason.trim(),
      });
      toast.success("Đã lưu phần bổ sung và lý do.");
      setAmending(false);
      setReason("");
      await onChanged();
    } catch (error) {
      toast.error(getCommandErrorMessage(error, "Chưa bổ sung được hồ sơ. Chỉ bổ sung được trong ngày hoàn thành."));
    } finally {
      setSaving(false);
    }
  };

  if (!isEditing && !amending) {
    const view = clinicalValuesOf(medicalRecord);
    const row = (label: string, value: string, empty = "Chưa có") => (
      <div>
        <div className="form-label">{label}</div>
        <div className="text-neutral-700 whitespace-pre-line">{value || <span className="text-neutral-400">{empty}</span>}</div>
      </div>
    );
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm md:grid-cols-2">
          {row("Lý do khám", view.chiefComplaint)}
          {row("Chẩn đoán", view.diagnosis || view.finalDiagnosis || medicalRecord.professionalConclusion || "")}
          {row("Hướng xử lý", view.followUp)}
          {row("Hẹn tái khám", view.reExaminationDate ? fmtDate(view.reExaminationDate) : "", "Chưa hẹn")}
          {view.finalDiagnosis && view.diagnosis && row("Chẩn đoán xác định", view.finalDiagnosis)}
          {medicalRecord.professionalConclusion && row("Kết luận chuyên môn", medicalRecord.professionalConclusion)}
          {view.examinationNote && row("Ghi chú khám", view.examinationNote)}
          {view.usedMaterials && row("Vật liệu đã dùng", view.usedMaterials)}
          {medicalRecord.toothPosition && row("Vị trí răng (ghi tay, dữ liệu cũ)", medicalRecord.toothPosition)}
        </div>
        {medicalRecord.editedAfterDone && (
          <p className="text-xs text-neutral-500">Hồ sơ đã được bổ sung sau hoàn tất{medicalRecord.lastEditedAt ? ` lúc ${new Date(medicalRecord.lastEditedAt).toLocaleString("vi-VN")}` : ""}.</p>
        )}
        <div className="flex flex-wrap gap-2">
          {editable && (
            <button type="button" className="btn btn-secondary" onClick={() => setEditing(true)}>Sửa phiếu khám</button>
          )}
          {amendable && (
            <button type="button" className="btn btn-secondary" onClick={() => setAmending(true)}>Bổ sung hồ sơ có lý do</button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {amending && (
        <div className="rounded-xl border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm text-yellow-800 dark:border-yellow-800 dark:bg-yellow-800/30 dark:text-yellow-200">
          Phần bổ sung được lưu cùng lý do và thời điểm trong lịch sử hồ sơ.
        </div>
      )}
      <ClinicalFields
        idPrefix={amending ? "amend" : "record"}
        values={values}
        onChange={setValues}
        showMissing={showMissing && !amending}
        hideChiefComplaint={amending}
      />
      {amending && (
        <div>
          <label className="form-label" htmlFor={reasonId}>Lý do bổ sung <span className="text-red-500">*</span></label>
          <textarea
            id={reasonId}
            className={`form-input ${reasonError ? "border-red-400!" : ""}`}
            rows={2}
            value={reason}
            aria-invalid={reasonError || undefined}
            onChange={(e) => { setReason(e.target.value); if (reasonError) setReasonError(false); }}
            placeholder="Ví dụ: Bổ sung kết luận sau khi xem lại phim X-quang"
          />
          {reasonError && <p className="mt-1 text-xs text-red-600">Nhập lý do trước khi lưu phần bổ sung.</p>}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-primary" disabled={saving} onClick={amending ? handleAmend : handleSave}>
          {saving ? "Đang lưu..." : amending ? "Lưu phần bổ sung" : "Lưu phiếu khám"}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={saving}
          onClick={() => { setEditing(false); setAmending(false); setReason(""); setValues(clinicalValuesOf(medicalRecord)); }}
        >
          Hủy
        </button>
      </div>
    </div>
  );
}
