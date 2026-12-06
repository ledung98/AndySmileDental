// Mục "Bài viết" trên thanh nav máy tính: có danh mục bật menu thì là nút mở bảng thả xuống, không thì là link thường.
// Bấm để mở (không phụ thuộc rê chuột), Esc hoặc bấm ra ngoài để đóng, đóng thì trả focus về nút
import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import type { MenuCategory } from "./useMenuCategories";

interface ArticleNavMenuProps {
  items: MenuCategory[];
  // Thêm hiệu ứng gạch chân của landing
  drawClass?: string;
}

export default function ArticleNavMenu({ items, drawClass = "" }: ArticleNavMenuProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  const active = pathname.startsWith("/bai-viet") || pathname.startsWith("/chuyen-muc");

  // Đổi trang thì đóng bảng; so sánh ngay lúc render như menu mobile của PublicHeader
  const [routeKey, setRouteKey] = useState(pathname);
  if (routeKey !== pathname) {
    setRouteKey(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  if (items.length === 0) {
    return (
      <NavLink to="/bai-viet" className={({ isActive }) => `nav-item ${drawClass} ${isActive || active ? "nav-item-active" : ""}`}>
        Bài viết
      </NavLink>
    );
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className={`nav-item ${drawClass} gap-1 ${active ? "nav-item-active" : ""}`}
      >
        Bài viết
        <i className={`ph-bold ph-caret-down text-[12px] transition-transform duration-150 ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div
          id={panelId}
          className="absolute left-0 top-full z-40 mt-2 w-64 rounded-2xl border border-line bg-surface-raised p-2 shadow-lg"
        >
          <ul className="flex flex-col text-[14px]">
            <li>
              <Link to="/bai-viet" className="flex min-h-11 items-center rounded-xl px-3 font-medium text-ink hover:bg-brand-soft hover:text-brand">
                Tất cả bài viết
              </Link>
            </li>
            <li className="my-1 border-t border-line" aria-hidden />
            {items.map((c) => (
              <li key={c.slug}>
                <Link
                  to={`/chuyen-muc/${c.slug}`}
                  aria-current={pathname === `/chuyen-muc/${c.slug}` ? "page" : undefined}
                  className={`flex min-h-11 items-center rounded-xl hover:bg-brand-soft hover:text-brand ${c.level === 1 ? "pl-7 pr-3 text-muted" : "px-3 font-medium text-ink"}`}
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
