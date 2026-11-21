import { useState } from "react";
import { addRecordEntry, createMedicalRecord } from "../../../../api/medicalRecordApi";
import { toast } from "sonner";

interface Props {
  bookingId: string;
  isDone: boolean;
  /* serviceType lấy từ booking để hiển thị readonly, không cho bác sĩ chọn lại */
  bookingServiceType?: number | null;
  onCreated: () => Promise<void>;
  onCancel: () => void;
}

// Cho bác sĩ ghi nội dung khám ngay, sau đó tạo phiếu và chi tiết tối thiểu khi lưu.
export function MedicalRecordCreateForm({ bookingId, bookingServiceType, onCreated, onCancel }: Props) {
  const [saving, setSaving] = useState(false);
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [treatmentNote, setTreatmentNote] = useState("");
  const [toothPosition, setToothPosition] = useState("");
  const [reExaminationDate, setReExaminationDate] = useState("");

  // Niềng răng (serviceType=1) không dùng vị trí răng FDI riêng lẻ
  const isBraces = bookingServiceType === 1;

  const handleCreate = async () => {
    if (!chiefComplaint.trim() || !diagnosis.trim() || !treatmentNote.trim()) {
      toast.warning("Vui lòng nhập lý do khám, nhận định và hướng xử lý.");
      return;
    }
    setSaving(true);
    try {
      const response = await createMedicalRecord(bookingId, {
        initialDiagnosis: diagnosis.trim(),
        followUpNote: treatmentNote.trim(),
        toothPosition: !isBraces && toothPosition.trim() ? toothPosition.trim() : undefined,
        reExaminationDate: reExaminationDate || undefined,
      });
      try {
        await addRecordEntry(response.data.data.medicalRecordId, {
          chiefComplaint: chiefComplaint.trim(),
          treatmentNote: treatmentNote.trim(),
        });
      } catch {
        toast.warning("Đã lưu phiếu khám, nhưng chưa lưu được lý do khám. Vui lòng bổ sung trên phiếu.");
        await onCreated();
        return;
      }
      toast.success("Đã lưu phiếu khám.");
      await onCreated();
    } catch {
      toast.error("Lưu phiếu khám thất bại. Vui lòng kiểm tra lại.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">

      <p className="text-sm text-neutral-500">Ghi nhanh nội dung khám, sau đó lưu một lần.</p>
      <div>
        <label className="form-label" htmlFor="new-chief-complaint">Lý do khám</label>
        <input id="new-chief-complaint" className="form-input" value={chiefComplaint} onChange={(e) => setChiefComplaint(e.target.value)} placeholder="Ví dụ: Đau răng hàm bên phải" />
      </div>
      <div>
        <label className="form-label" htmlFor="new-diagnosis">Nhận định</label>
        <textarea id="new-diagnosis" className="form-input" rows={2} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} placeholder="Ví dụ: Sâu răng 16" />
      </div>
      <div>
        <label className="form-label" htmlFor="new-treatment">Xử lý / hướng theo dõi</label>
        <textarea id="new-treatment" className="form-input" rows={2} value={treatmentNote} onChange={(e) => setTreatmentNote(e.target.value)} placeholder="Ví dụ: Cần trám răng 16" />
      </div>

      {/* Vị trí răng — tùy chọn, không hiện cho Niềng răng */}
      {!isBraces && (
        <div>
          <label className="form-label">Vị trí răng (FDI) — tùy chọn</label>
          <input
            className="form-input"
            placeholder="Ví dụ: 16, 17, 26"
            value={toothPosition}
            onChange={(e) => setToothPosition(e.target.value)}
          />
        </div>
      )}
      <div>
        <label className="form-label" htmlFor="new-re-examination">Ngày tái khám dự kiến (nếu cần)</label>
        <input id="new-re-examination" type="date" className="form-input" value={reExaminationDate} onChange={(e) => setReExaminationDate(e.target.value)} />
      </div>

      <div className="flex gap-2 pt-1">
        <button className="btn btn-primary" disabled={saving} onClick={handleCreate}>
          {saving ? "Đang lưu..." : "Lưu phiếu khám"}
        </button>
        <button className="btn btn-secondary" disabled={saving} onClick={onCancel}>Huỷ</button>
      </div>
    </div>
  );
}
