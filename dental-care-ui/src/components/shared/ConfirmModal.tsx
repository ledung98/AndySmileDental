// Modal xác nhận hành động — dùng chung toàn app thay cho confirm() của browser

interface ConfirmModalProps {
  // Kiểm soát hiển thị — nếu false thì không render gì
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
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs">
      <div className="card w-full max-w-sm p-6 space-y-4">
        <h2 className="text-base font-medium text-neutral-800">{title}</h2>
        <p className="text-sm text-neutral-500">{message}</p>
        <div className="flex justify-end gap-2 pt-1">
          <button
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={submitting}
          >
            {cancelLabel}
          </button>
          <button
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
