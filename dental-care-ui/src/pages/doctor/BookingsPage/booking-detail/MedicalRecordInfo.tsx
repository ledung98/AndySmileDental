import { useState } from "react";
import {
  updateMedicalRecord,
  type MedicalRecordResponse,
} from "../../../../api/medicalRecordApi";
import { toast } from "sonner";

interface Props {
  medicalRecord: MedicalRecordResponse;
  editable: boolean;
  onChanged: () => Promise<void>;
}

// Hiển thị và chỉnh sửa thông tin tổng quát của phiếu khám: chẩn đoán, vị trí răng, ngày tái khám
export function MedicalRecordInfo({ medicalRecord, editable, onChanged }: Props) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    initialDiagnosis: medicalRecord.initialDiagnosis ?? "",
    toothPosition: medicalRecord.toothPosition ?? "",
    reExaminationDate: medicalRecord.reExaminationDate ?? "",
  });

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateMedicalRecord(medicalRecord.medicalRecordId, {
        initialDiagnosis: form.initialDiagnosis || undefined,
        toothPosition: form.toothPosition || undefined,
        reExaminationDate: form.reExaminationDate || undefined,
      });
      toast.success("Cập nhật phiếu khám thành công.");
      setEditing(false);
      await onChanged();
    } catch {
      toast.error("Cập nhật phiếu khám thất bại.");
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
        <div>
          <div className="form-label">Chẩn đoán ban đầu</div>
          <div className="text-neutral-700">
            {medicalRecord.initialDiagnosis || <span className="text-neutral-400">Chưa có</span>}
          </div>
        </div>
        <div>
          <div className="form-label">Vị trí răng (FDI)</div>
          <div className="text-neutral-700">
            {medicalRecord.toothPosition || <span className="text-neutral-400">Chưa có</span>}
          </div>
        </div>
        <div>
          <div className="form-label">Ngày tái khám dự kiến</div>
          <div className="text-neutral-700">
            {medicalRecord.reExaminationDate || <span className="text-neutral-400">Chưa hẹn</span>}
          </div>
        </div>
        <div className="flex items-end">
          <button
            className="btn btn-secondary"
            onClick={() => setEditing(true)}
            disabled={!editable}
            title={editable ? undefined : "Phiếu khám tạo ngày khác, chỉ xem"}
          >
            Sửa thông tin
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="form-label">Chẩn đoán ban đầu</label>
        <textarea
          className="form-input"
          rows={2}
          value={form.initialDiagnosis}
          onChange={(e) => setForm({ ...form, initialDiagnosis: e.target.value })}
        />
      </div>
      <div>
        <label className="form-label">Vị trí răng (FDI)</label>
        <input
          className="form-input"
          value={form.toothPosition}
          onChange={(e) => setForm({ ...form, toothPosition: e.target.value })}
        />
      </div>
      <div>
        <label className="form-label">Ngày tái khám dự kiến</label>
        <input
          type="date"
          className="form-input"
          value={form.reExaminationDate}
          onChange={(e) => setForm({ ...form, reExaminationDate: e.target.value })}
        />
      </div>
      <div className="flex gap-2">
        <button className="btn btn-primary" disabled={saving} onClick={handleSave}>
          {saving ? "Đang lưu..." : "Lưu"}
        </button>
        <button className="btn btn-secondary" onClick={() => setEditing(false)}>Huỷ</button>
      </div>
    </div>
  );
}
