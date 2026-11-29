// Modal nhập lý do từ chối — dùng chung cho từ chối 1 lịch và từ chối hàng loạt
import { useState } from "react";
import { createPortal } from "react-dom";
import DialogA11y from "../../../../components/shared/DialogA11y";

interface RejectModalProps {
  title: string;
  description: string;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
  submitting: boolean;
}

export default function RejectModal({
  title,
  description,
  onClose,
  onConfirm,
  submitting,
}: RejectModalProps) {
  const [reason, setReason] = useState("");

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 backdrop-blur-sm p-4">
      <DialogA11y onClose={onClose} />
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-surface-raised shadow-lg">
        <div className="flex items-center justify-between p-5 border-b border-neutral-200">
          <div>
            <p className="text-base font-medium text-neutral-800">{title}</p>
            <p className="text-xs text-neutral-400 mt-0.5">{description}</p>
          </div>
          <button
            onClick={onClose}
            disabled={submitting}
            className="btn btn-secondary btn-sm w-8 h-8 flex items-center justify-center shrink-0"
          >
            ✕
          </button>
        </div>

        <div className="p-5 space-y-2">
          {/* Ô nhập lý do từ chối */}
          <textarea
            className="form-input resize-none w-full"
            rows={3}
            placeholder="Nhập lý do từ chối (bắt buộc)..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
          />
          <p className="text-right text-xs text-neutral-300">
            {reason.length}/500
          </p>
        </div>

        <div className="flex justify-end gap-2 p-5 border-t border-neutral-200">
          <button
            onClick={onClose}
            disabled={submitting}
            className="btn btn-secondary btn-sm"
          >
            Hủy
          </button>
          <button
            onClick={() => onConfirm(reason)}
            disabled={submitting || reason.trim().length === 0}
            className="btn btn-danger btn-sm disabled:opacity-60"
          >
            {submitting ? "Đang xử lý..." : "Xác nhận từ chối"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
