// Khung gập được ở cột phải trang soạn bài, mặc định mở
import { useEffect, useRef, type ReactNode } from "react";

interface EditorPanelProps {
  title: string;
  // Có lỗi bên trong thì tự mở lại để người dùng thấy ô cần sửa
  hasError?: boolean;
  children: ReactNode;
}

export default function EditorPanel({ title, hasError, children }: EditorPanelProps) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (hasError && ref.current) ref.current.open = true;
  }, [hasError]);

  return (
    <details ref={ref} open className="card p-0! group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-6 py-3 [&::-webkit-details-marker]:hidden">
        <h2 className="text-[16px] font-semibold text-ink">{title}</h2>
        <i className="ph-bold ph-caret-down text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-4 px-6 pb-6">{children}</div>
    </details>
  );
}
