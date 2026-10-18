// Component nút hành động cuối dòng bảng — dùng chung toàn app
// mode="inline" (mặc định): render nút cạnh nhau
// mode="dropdown": render nút 3 chấm, click mở menu nổi qua portal
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";

export type RowActionVariant = "primary" | "secondary" | "danger" | "warning";

export interface RowAction {
  // Label hiển thị trên nút hoặc trong menu dropdown
  label: string;
  // Variant màu — mặc định secondary
  variant?: RowActionVariant;
  // Callback khi bấm
  onClick: () => void;
  // Ẩn action nếu true
  hidden?: boolean;
  // Disable action khi đang xử lý
  disabled?: boolean;
}

interface RowActionsProps {
  actions: RowAction[];
  // "inline": nút cạnh nhau | "dropdown": menu 3 chấm — mặc định inline
  mode?: "inline" | "dropdown";
}

const INLINE_VARIANT_CLASS: Record<RowActionVariant, string> = {
  primary: "btn btn-primary py-1 px-2.5 text-xs",
  secondary: "btn btn-secondary py-1 px-2.5 text-xs",
  danger: "btn btn-danger py-1 px-2.5 text-xs",
  warning: "btn py-1 px-2.5 text-xs bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 rounded-xl",
};

const DROPDOWN_VARIANT_CLASS: Record<RowActionVariant, string> = {
  primary: "text-teal-700 dark:text-teal-400",
  secondary: "text-neutral-700 dark:text-neutral-300",
  danger: "text-red-600 dark:text-red-400",
  warning: "text-amber-600 dark:text-amber-400",
};

export default function RowActions({ actions, mode = "inline" }: RowActionsProps) {
  const visible = actions.filter((a) => !a.hidden);
  if (visible.length === 0) return null;

  if (mode === "inline") {
    return (
      <div className="flex items-center justify-end gap-2">
        {visible.map((action, i) => (
          <button
            key={i}
            onClick={action.onClick}
            disabled={action.disabled}
            className={`${INLINE_VARIANT_CLASS[action.variant ?? "secondary"]} disabled:opacity-50`}
          >
            {action.label}
          </button>
        ))}
      </div>
    );
  }

  return <DropdownMenu actions={visible} />;
}

// Sub-component dropdown — tách riêng để giữ state open/position độc lập từng row
function DropdownMenu({ actions }: { actions: RowAction[] }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  // Đóng menu khi click ra ngoài
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("[data-row-menu-dropdown]")) return;
      setOpen(false);
      setPos(null);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  function toggle() {
    if (open) {
      setOpen(false);
      setPos(null);
      return;
    }
    if (btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setPos({ top: rect.bottom + 4, right: window.innerWidth - rect.right });
    }
    setOpen(true);
  }

  return (
    <div className="flex items-center justify-center">
      <button
        ref={btnRef}
        onClick={(e) => { e.stopPropagation(); toggle(); }}
        className="btn btn-secondary px-2.5 py-1 text-xs font-bold tracking-widest"
      >
        •••
      </button>

      {open && pos && createPortal(
        <div
          data-row-menu-dropdown
          style={{ position: "fixed", top: pos.top, right: pos.right, zIndex: 99999 }}
          className="w-44 bg-surface-raised border border-neutral-200 dark:border-neutral-700 rounded-xl shadow-lg overflow-hidden"
        >
          {actions.map((action, i) => (
            <button
              key={i}
              disabled={action.disabled}
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
                setPos(null);
                action.onClick();
              }}
              className={`w-full text-left px-4 py-2.5 text-sm transition-colors disabled:opacity-50 hover:[background:rgba(224,255,255,0.55)] dark:hover:bg-neutral-800 ${
                DROPDOWN_VARIANT_CLASS[action.variant ?? "secondary"]
              }`}
            >
              {action.label}
            </button>
          ))}
        </div>,
        document.body
      )}
    </div>
  );
}
