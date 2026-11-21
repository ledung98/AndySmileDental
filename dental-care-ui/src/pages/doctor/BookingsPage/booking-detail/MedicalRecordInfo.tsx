import { useEffect, useState } from "react";
import {
  amendMedicalRecord,
  addRecordEntry,
  updateMedicalRecord,
  updateRecordEntry,
  type MedicalRecordResponse,
} from "../../../../api/medicalRecordApi";
import { toast } from "sonner";

interface Props {
  medicalRecord: MedicalRecordResponse;
  editable: boolean;
  amendable: boolean;
  onChanged: () => Promise<void>;
}

// Hiển thị và chỉnh sửa thông tin tổng quát của phiếu khám: chẩn đoán, vị trí răng, ngày tái khám
export function MedicalRecordInfo({ medicalRecord, editable, amendable, onChanged }: Props) {
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [amending, setAmending] = useState(false);
  const [reason, setReason] = useState("");
  const entry = medicalRecord.entries[0];
  const [chiefComplaint, setChiefComplaint] = useState(entry?.chiefComplaint ?? "");
  const [treatmentNote, setTreatmentNote] = useState(entry?.treatmentNote ?? medicalRecord.followUpNote ?? "");
  const [form, setForm] = useState({
    initialDiagnosis: medicalRecord.initialDiagnosis ?? "",
    finalDiagnosis: medicalRecord.finalDiagnosis ?? "",
    professionalConclusion: medicalRecord.professionalConclusion ?? "",
    followUpNote: medicalRecord.followUpNote ?? "",
    toothPosition: medicalRecord.toothPosition ?? "",
    reExaminationDate: medicalRecord.reExaminationDate ?? "",
  });

  useEffect(() => {
    setChiefComplaint(medicalRecord.entries[0]?.chiefComplaint ?? "");
    setTreatmentNote(medicalRecord.entries[0]?.treatmentNote ?? medicalRecord.followUpNote ?? "");
    setForm({
      initialDiagnosis: medicalRecord.initialDiagnosis ?? "",
      finalDiagnosis: medicalRecord.finalDiagnosis ?? "",
      professionalConclusion: medicalRecord.professionalConclusion ?? "",
      followUpNote: medicalRecord.followUpNote ?? "",
      toothPosition: medicalRecord.toothPosition ?? "",
      reExaminationDate: medicalRecord.reExaminationDate ?? "",
    });
  }, [medicalRecord]);

  const handleSave = async () => {
    if (!chiefComplaint.trim() || !(
      form.initialDiagnosis.trim() || form.finalDiagnosis.trim() || form.professionalConclusion.trim()
    ) || !treatmentNote.trim()) {
      toast.warning("Vui lòng nhập lý do khám, nhận định và hướng xử lý.");
      return;
    }
    setSaving(true);
    try {
      await updateMedicalRecord(medicalRecord.medicalRecordId, {
        initialDiagnosis: form.initialDiagnosis || undefined,
        followUpNote: treatmentNote.trim(),
        toothPosition: form.toothPosition || undefined,
        reExaminationDate: form.reExaminationDate || undefined,
      });
      if (entry) {
        await updateRecordEntry(entry.recordEntryId, {
          chiefComplaint: chiefComplaint.trim(),
          treatmentNote: treatmentNote.trim(),
        });
      } else {
        await addRecordEntry(medicalRecord.medicalRecordId, {
          chiefComplaint: chiefComplaint.trim(),
          treatmentNote: treatmentNote.trim(),
        });
      }
      toast.success("Cập nhật phiếu khám thành công.");
      setEditing(false);
      await onChanged();
    } catch {
      toast.error("Chưa lưu đủ nội dung phiếu khám. Vui lòng thử lại.");
      await onChanged();
    } finally {
      setSaving(false);
    }
  };

  const handleAmend = async () => {
    if (!reason.trim()) {
      toast.warning("Vui lòng nhập lý do bổ sung hồ sơ.");
      return;
    }
    setSaving(true);
    try {
      await amendMedicalRecord(medicalRecord.medicalRecordId, {
        initialDiagnosis: form.initialDiagnosis || undefined,
        followUpNote: treatmentNote.trim() || undefined,
        toothPosition: form.toothPosition || undefined,
        reExaminationDate: form.reExaminationDate || undefined,
        reason: reason.trim(),
      });
      toast.success("Đã lưu phần bổ sung và lý do chỉnh sửa.");
      setAmending(false);
      setReason("");
      await onChanged();
    } catch {
      toast.error("Không thể bổ sung hồ sơ. Kiểm tra thời hạn chỉnh sửa trong ngày.");
    } finally {
      setSaving(false);
    }
  };

  if ((!editable || !editing) && !amending) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm md:grid-cols-2">
          <div>
            <div className="form-label">Lý do khám</div>
            <div className="text-neutral-700">{entry?.chiefComplaint || <span className="text-neutral-400">Chưa có</span>}</div>
          </div>
          <div>
            <div className="form-label">Nhận định</div>
            <div className="text-neutral-700">{medicalRecord.initialDiagnosis || medicalRecord.finalDiagnosis || medicalRecord.professionalConclusion || <span className="text-neutral-400">Chưa có</span>}</div>
          </div>
          <div>
            <div className="form-label">Xử lý / hướng theo dõi</div>
            <div className="text-neutral-700">{entry?.treatmentNote || medicalRecord.followUpNote || <span className="text-neutral-400">Chưa có</span>}</div>
          </div>
          <div>
            <div className="form-label">Vị trí răng (FDI)</div>
            <div className="text-neutral-700">{medicalRecord.toothPosition || <span className="text-neutral-400">Chưa có</span>}</div>
          </div>
          <div>
            <div className="form-label">Ngày tái khám dự kiến</div>
            <div className="text-neutral-700">{medicalRecord.reExaminationDate || <span className="text-neutral-400">Chưa hẹn</span>}</div>
          </div>
        </div>
        {(medicalRecord.finalDiagnosis || medicalRecord.professionalConclusion) && (
          <details className="text-sm text-neutral-600">
            <summary className="cursor-pointer">Xem nội dung chuyên môn đã lưu</summary>
            {medicalRecord.finalDiagnosis && <p className="mt-2">Chẩn đoán xác định: {medicalRecord.finalDiagnosis}</p>}
            {medicalRecord.professionalConclusion && <p className="mt-1">Kết luận chuyên môn: {medicalRecord.professionalConclusion}</p>}
          </details>
        )}
        {medicalRecord.editedAfterDone && (
          <p className="text-xs text-neutral-500">Hồ sơ đã được bổ sung sau hoàn tất{medicalRecord.lastEditedAt ? ` lúc ${new Date(medicalRecord.lastEditedAt).toLocaleString("vi-VN")}` : ""}.</p>
        )}
        {editable && (
          <button type="button" className="btn btn-secondary" onClick={() => setEditing(true)}>
            Sửa phiếu khám
          </button>
        )}
        {amendable && (
          <button type="button" className="btn btn-secondary" onClick={() => setAmending(true)}>
            Bổ sung hồ sơ có lưu lý do
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {amending && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Nội dung bổ sung sẽ được lưu cùng lý do và thời điểm chỉnh sửa trong lịch sử hồ sơ.
        </div>
      )}
      {!amending && <div>
        <label className="form-label" htmlFor="record-chief-complaint">Lý do khám</label>
        <input id="record-chief-complaint" className="form-input" value={chiefComplaint} onChange={(e) => setChiefComplaint(e.target.value)} />
      </div>}
      <div>
        <label className="form-label" htmlFor="record-diagnosis">Nhận định</label>
        <textarea id="record-diagnosis" className="form-input" rows={2} value={form.initialDiagnosis} onChange={(e) => setForm({ ...form, initialDiagnosis: e.target.value })} />
      </div>
      <div>
        <label className="form-label" htmlFor="record-treatment">Xử lý / hướng theo dõi</label>
        <textarea id="record-treatment" className="form-input" rows={2} value={treatmentNote} onChange={(e) => setTreatmentNote(e.target.value)} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className="form-label">Vị trí răng (FDI)</label>
          <input className="form-input" value={form.toothPosition} onChange={(e) => setForm({ ...form, toothPosition: e.target.value })} />
        </div>
        <div>
          <label className="form-label">Ngày tái khám dự kiến</label>
          <input type="date" className="form-input" value={form.reExaminationDate} onChange={(e) => setForm({ ...form, reExaminationDate: e.target.value })} />
        </div>
      </div>
      {amending && (
        <div>
          <label className="form-label">Lý do bổ sung <span className="text-red-500">*</span></label>
          <textarea className="form-input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ví dụ: Bổ sung kết luận sau khi xem lại phim X-quang" />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn btn-primary" disabled={saving} onClick={amending ? handleAmend : handleSave}>
          {saving ? "Đang lưu..." : amending ? "Lưu phần bổ sung" : "Lưu thông tin phiếu khám"}
        </button>
        {!amending && <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => setEditing(false)}>Hủy sửa</button>}
        {amending && <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => { setAmending(false); setReason(""); }}>Hủy bổ sung</button>}
        <span className="text-xs text-neutral-400">{amending ? "Lý do và thời điểm sẽ được lưu audit." : "Có thể cập nhật khi ca đang khám."}</span>
      </div>
    </div>
  );
}
