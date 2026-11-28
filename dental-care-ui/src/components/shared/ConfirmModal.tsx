// Modal xác nhận hành động, dùng chung toàn app thay cho confirm() của browser
import { useEffect, useId, useRef } from "react";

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
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  // Giữ onCancel và submitting mới nhất để listener bàn phím không phải gắn lại mỗi lần render
  const onCancelRef = useRef(onCancel);
  const submittingRef = useRef(submitting);
  useEffect(() => {
    onCancelRef.current = onCancel;
    submittingRef.current = submitting;
  });

  // Khi mở: nhớ phần tử đang focus, đưa focus vào nút Huỷ (lựa chọn an toàn),
  // giữ Tab xoay vòng trong modal, Esc để đóng. Khi đóng: trả focus về nút đã mở modal.
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (!submittingRef.current) onCancelRef.current();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled])"),
      );
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !dialogRef.current.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !dialogRef.current.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        className="card w-full max-w-sm p-6 space-y-4"
      >
        <h2 id={titleId} className="text-base font-medium text-neutral-800">{title}</h2>
        <p id={messageId} className="text-sm text-neutral-500">{message}</p>
        <div className="flex justify-end gap-2 pt-1">
          <button
            ref={cancelRef}
            type="button"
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
