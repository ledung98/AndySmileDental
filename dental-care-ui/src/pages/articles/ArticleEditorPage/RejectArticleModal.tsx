// Modal Admin trả bài chờ duyệt về Nháp, bắt buộc ghi lý do để lễ tân biết cần sửa gì
import { useRef, useState } from "react";
import DialogA11y from "../../../components/shared/DialogA11y";

interface RejectArticleModalProps {
  title: string;
  submitting: boolean;
  onConfirm: (note: string) => void;
  onCancel: () => void;
}

export default function RejectArticleModal({ title, submitting, onConfirm, onCancel }: RejectArticleModalProps) {
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const noteRef = useRef<HTMLTextAreaElement>(null);

  const handleConfirm = () => {
    if (!note.trim()) {
      setError("Ghi lý do để người viết biết cần sửa gì");
      noteRef.current?.focus();
      return;
    }
    onConfirm(note.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fadeIn">
      <DialogA11y onClose={onCancel} disableEscape={submitting} />
      <div role="dialog" aria-modal="true" aria-labelledby="reject-title"
        className="bg-surface-raised rounded-[20px] border border-line w-full max-w-md shadow-xl p-6 space-y-4">
        <h2 id="reject-title" className="text-[20px] font-semibold text-ink">Trả bài "{title}" về Nháp?</h2>
        <div>
          <label htmlFor="reject-note" className="form-label mb-1.5 block">
            Lý do trả bài <span className="text-danger">*</span>
          </label>
          <textarea
            id="reject-note"
            ref={noteRef}
            value={note}
            onChange={(e) => { setNote(e.target.value); if (error) setError(""); }}
            onBlur={(e) => { if (!e.target.value.trim() && e.target.value) setError("Ghi lý do để người viết biết cần sửa gì"); }}
            rows={4}
            maxLength={500}
            aria-invalid={!!error}
            aria-describedby="reject-note-error"
            placeholder="Ví dụ: Bổ sung nguồn tham khảo cho phần chi phí"
            className="form-input resize-none"
          />
          {error && <p id="reject-note-error" className="mt-1 text-[12px] text-danger">{error}</p>}
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onCancel} disabled={submitting} className="btn btn-secondary">Huỷ</button>
          <button type="button" onClick={handleConfirm} disabled={submitting} className="btn btn-primary">
            {submitting ? "Đang trả bài..." : "Trả bài"}
          </button>
        </div>
      </div>
    </div>
  );
}
