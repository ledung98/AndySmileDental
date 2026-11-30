// Gắn hành vi bàn phím chuẩn cho một modal có sẵn mà không phải sửa logic đóng mở của nó.
// Cách dùng: đặt <DialogA11y onClose={...} /> làm con đầu tiên của lớp phủ "fixed inset-0".
// Khi được mount: đánh dấu panel là dialog, đưa focus vào trong, giữ Tab xoay vòng trong modal,
// bấm Esc gọi onClose. Khi unmount (modal đóng): trả focus về phần tử đã mở modal.
import { useEffect, useRef } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Ngăn xếp các modal đang mở, chỉ modal trên cùng xử lý Esc và Tab
const dialogStack: HTMLElement[] = [];

function pushDialog(el: HTMLElement) {
  dialogStack.push(el);
}

function popDialog(el: HTMLElement) {
  const index = dialogStack.lastIndexOf(el);
  if (index >= 0) dialogStack.splice(index, 1);
}

function isTopDialog(el: HTMLElement) {
  return dialogStack[dialogStack.length - 1] === el;
}

// Lấy danh sách phần tử nhận focus đang hiển thị bên trong vùng chứa
function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.offsetParent !== null || el === document.activeElement,
  );
}

// Xử lý Tab và Shift+Tab để focus không lọt ra khỏi modal
function trapTab(e: KeyboardEvent, container: HTMLElement) {
  const focusables = getFocusable(container);
  if (focusables.length === 0) {
    e.preventDefault();
    return;
  }
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = document.activeElement;
  if (e.shiftKey && (active === first || !container.contains(active))) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (active === last || !container.contains(active))) {
    e.preventDefault();
    first.focus();
  }
}

interface DialogA11yProps {
  // Hàm đóng modal, gọi khi bấm Esc. Bỏ trống nếu modal không cho đóng bằng Esc.
  onClose?: () => void;
  // Tạm khoá Esc, ví dụ khi đang gửi dữ liệu
  disableEscape?: boolean;
  // Dùng khi đặt marker ngay trong panel (ví dụ drawer có lớp phủ là phần tử anh em riêng)
  panelIsParent?: boolean;
}

export default function DialogA11y({ onClose, disableEscape = false, panelIsParent = false }: DialogA11yProps) {
  const markerRef = useRef<HTMLSpanElement>(null);
  // Giữ giá trị mới nhất để listener không phải gắn lại mỗi lần render
  const onCloseRef = useRef(onClose);
  const disableEscapeRef = useRef(disableEscape);
  useEffect(() => {
    onCloseRef.current = onClose;
    disableEscapeRef.current = disableEscape;
  });

  useEffect(() => {
    const overlay = markerRef.current?.parentElement;
    if (!overlay) return;

    // Panel là phần tử con đầu tiên không phải marker; nếu không có thì dùng chính lớp phủ
    const panel = panelIsParent
      ? overlay
      : (Array.from(overlay.children).find(
        (el) => !(el as HTMLElement).dataset.dialogMarker,
      ) as HTMLElement | undefined) ?? overlay;
    if (!panel.getAttribute("role")) panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    if (!panel.hasAttribute("tabindex")) panel.setAttribute("tabindex", "-1");

    const previouslyFocused = document.activeElement as HTMLElement | null;
    pushDialog(overlay);

    // Ưu tiên phần tử đánh dấu data-autofocus, sau đó tới ô nhập đầu tiên, cuối cùng là panel
    const initial =
      overlay.querySelector<HTMLElement>("[data-autofocus]") ??
      overlay.querySelector<HTMLElement>(
        'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])',
      ) ??
      panel;
    initial.focus({ preventScroll: true });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isTopDialog(overlay)) return;
      if (e.key === "Escape") {
        if (disableEscapeRef.current || !onCloseRef.current) return;
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key === "Tab") trapTab(e, overlay);
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      popDialog(overlay);
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
    // panelIsParent là cấu hình cố định của từng modal, thực tế không đổi sau khi mount
  }, [panelIsParent]);

  return <span ref={markerRef} data-dialog-marker="true" hidden />;
}
