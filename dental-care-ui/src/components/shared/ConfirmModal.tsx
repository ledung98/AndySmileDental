// Modal xác nhận hành động, dùng chung toàn app thay cho confirm() của browser
import { useId } from "react";
import DialogA11y from "./DialogA11y";

interface ConfirmModalProps {
  // Kiểm soát hiển thị, nếu false thì không render gì
  open?: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  confirmVariant?: "danger" | "primary";
  submitting?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({
  open = true,
  title,
  message,
  confirmLabel,
  cancelLabel = "Huỷ",
  confirmVariant = "primary",
  submitting = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const titleId = useId();
  const messageId = useId();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      {/* Focus vào nút Huỷ (lựa chọn an toàn), Esc để huỷ, Tab giữ trong modal, đóng thì trả focus */}
      <DialogA11y onClose={onCancel} disableEscape={submitting} />
      <div
        role="alertdialog"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        className="card w-full max-w-sm p-6 space-y-4"
      >
        <h2 id={titleId} className="text-base font-medium text-neutral-800">{title}</h2>
        <p id={messageId} className="text-sm text-neutral-500">{message}</p>
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            data-autofocus
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={submitting}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${confirmVariant === "danger" ? "btn-danger" : "btn-primary"} disabled:opacity-50`}
            onClick={onConfirm}
            disabled={submitting}
          >
            {submitting ? "Đang xử lý..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
