// Modal merge hai hồ sơ bệnh nhân — hồ sơ phụ sẽ bị xoá, dữ liệu chuyển sang hồ sơ chính
import { useState } from "react";
import { toast } from "sonner";
import { mergePatients } from "../../../../api/patientApi";
import { getErrorMessage } from "../../../../utils/errorUtils";
import DialogA11y from "../../../../components/shared/DialogA11y";

interface MergePatientModalProps {
  onMerged: () => void;
  onClose: () => void;
}

export default function MergePatientModal({ onMerged, onClose }: MergePatientModalProps) {
  const [primaryId, setPrimaryId] = useState("");
  const [secondaryId, setSecondaryId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleMerge = async () => {
    if (!primaryId.trim() || !secondaryId.trim()) {
      toast.warning("Vui lòng nhập đủ mã patient chính và phụ");
      return;
    }
    if (primaryId.trim() === secondaryId.trim()) {
      toast.warning("Không thể merge một patient với chính nó");
      return;
    }
    setSubmitting(true);
    try {
      await mergePatients({
        primaryPatientId: primaryId.trim(),
        secondaryPatientId: secondaryId.trim(),
      });
      toast.success("Merge hồ sơ thành công");
      onMerged();
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err, "Merge thất bại"));
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit = primaryId.trim().length > 0 && secondaryId.trim().length > 0 && !submitting;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <DialogA11y onClose={onClose} />
      <div className="card p-0 w-full max-w-md">
        <div className="flex items-center justify-between p-5 border-b border-neutral-200">
          <h2 className="text-base font-medium text-neutral-800">Merge hồ sơ bệnh nhân</h2>
          <button
            onClick={onClose}
            disabled={submitting}
            className="btn btn-secondary btn-sm w-8 h-8 flex items-center justify-center"
          >
            ✕
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-800">
            Toàn bộ booking và medical record của hồ sơ phụ sẽ chuyển sang hồ sơ chính.
            Hồ sơ phụ sẽ bị xoá vĩnh viễn và thao tác không thể hoàn tác.
          </div>

          <div className="space-y-3">
            <div>
              <label className="form-label">Patient ID chính</label>
              <input
                className="form-input"
                placeholder="pat-001"
                value={primaryId}
                onChange={(e) => setPrimaryId(e.target.value)}
                disabled={submitting}
              />
            </div>
            <div>
              <label className="form-label">Patient ID phụ (sẽ bị xoá)</label>
              <input
                className="form-input"
                placeholder="pat-002"
                value={secondaryId}
                onChange={(e) => setSecondaryId(e.target.value)}
                disabled={submitting}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 p-5 border-t border-neutral-200">
          <button
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            disabled={submitting}
          >
            Huỷ
          </button>
          <button
            className="btn btn-danger btn-sm disabled:opacity-60"
            onClick={handleMerge}
            disabled={!canSubmit}
          >
            {submitting ? "Đang xử lý..." : "Xác nhận Merge"}
          </button>
        </div>
      </div>
    </div>
  );
}
