import { useState } from "react";
import { addRecordEntry, createMedicalRecord } from "../../../../api/medicalRecordApi";
import { toast } from "sonner";
import { getCommandErrorMessage } from "../../../../utils/errorUtils";
import { ClinicalFields } from "./ClinicalFields";
import { emptyClinicalValues, type ClinicalValues } from "./clinicalValues";

interface Props {
  bookingId: string;
  /* Ghi chú bệnh nhân nhập khi đặt lịch, điền sẵn vào Lý do khám */
  initialComplaint?: string | null;
  /* Bác sĩ đã bấm Hoàn thành mà hồ sơ còn thiếu: tô đỏ ô thiếu */
  showMissing?: boolean;
  onCreated: () => Promise<void>;
}

// Phiếu khám mới: lưu nháp được khi mới có một phần, điều kiện đủ chỉ kiểm lúc hoàn thành ca.
export function MedicalRecordCreateForm({ bookingId, initialComplaint, showMissing = false, onCreated }: Props) {
  const [saving, setSaving] = useState(false);
  const [values, setValues] = useState<ClinicalValues>({
    ...emptyClinicalValues,
    chiefComplaint: initialComplaint?.trim() ?? "",
  });
  const [emptyError, setEmptyError] = useState(false);

  const handleCreate = async () => {
    const v = values;
    if (!v.chiefComplaint.trim() && !v.diagnosis.trim() && !v.followUp.trim()) {
      setEmptyError(true);
      return;
    }
    setSaving(true);
    try {
      const response = await createMedicalRecord(bookingId, {
        initialDiagnosis: v.diagnosis.trim() || undefined,
        finalDiagnosis: v.finalDiagnosis.trim() || undefined,
        followUpNote: v.followUp.trim() || undefined,
        reExaminationDate: v.reExaminationDate || undefined,
      });
      // Lý do khám, ghi chú khám và vật liệu nằm ở lần khám đầu tiên
      if (v.chiefComplaint.trim() || v.examinationNote.trim() || v.usedMaterials.trim()) {
        try {
          await addRecordEntry(response.data.data.medicalRecordId, {
            chiefComplaint: v.chiefComplaint.trim() || undefined,
            examinationNote: v.examinationNote.trim() || undefined,
            usedMaterials: v.usedMaterials.trim() || undefined,
          });
        } catch {
          toast.warning("Đã lưu phiếu khám, nhưng chưa lưu được lý do khám. Vui lòng bổ sung trên phiếu.");
          await onCreated();
          return;
        }
      }
      toast.success("Đã lưu phiếu khám.");
      await onCreated();
    } catch (error) {
      toast.error(getCommandErrorMessage(error, "Chưa lưu được phiếu khám, vui lòng thử lại."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <ClinicalFields
        idPrefix="new"
        values={values}
        onChange={(next) => { setValues(next); if (emptyError) setEmptyError(false); }}
        showMissing={showMissing}
      />
      {emptyError && <p className="text-sm text-red-600" role="alert">Nhập ít nhất một ô trước khi lưu.</p>}
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button type="button" className="btn btn-primary" disabled={saving} onClick={handleCreate}>
          {saving ? "Đang lưu..." : "Lưu phiếu khám"}
        </button>
        <span className="text-xs text-neutral-500">Lưu nháp được khi chưa đủ. Đủ ba ô mới hoàn thành được ca.</span>
      </div>
    </div>
  );
}
