// Menu xổ của header công khai: Tìm bác sĩ (theo khoa), mỗi chuyên mục gốc đang bật một mục xổ, cuối cùng là Giới thiệu.
// Máy tính: rê chuột mở sau 80ms, rời chuột đóng sau 180ms để đi chéo vào bảng không bị tắt; bấm, Esc và Tab cũng dùng được.
// Điện thoại: cùng nội dung dạng danh sách gập mở.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import type { Article, ArticleCategory } from "../../../types/article";
import { OFFERS } from "../../../pages/public/landing/constants";
import {
  groupDepartments,
  usePublicArticles,
  usePublicCategories,
  usePublicDoctors,
} from "./publicSiteData";

const OPEN_DELAY = 80;
const CLOSE_DELAY = 180;
const NEWS_LIMIT = 3;
// Chuyên mục khuyến mãi chưa có bài thì menu hiện ba ưu đãi đang áp dụng ở trang chủ
const PROMO_SLUG = "khuyen-mai";

interface MenuLink {
  to: string;
  title: string;
  sub?: string;
  count?: string;
}

interface MenuSection {
  key: string;
  label: string;
  links: MenuLink[];
  // Hai cột cho danh sách dài (khoa)
  columns?: 2;
  footer: MenuLink;
  featured?: Article;
  empty?: string;
}

const fmtDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("vi-VN") : undefined);

function buildSections(
  categories: ArticleCategory[],
  articles: Article[],
  departments: { name: string; total: number }[],
  doctorTotal: number,
): MenuSection[] {
  const sections: MenuSection[] = [
    {
      key: "doctors",
      label: "Tìm bác sĩ",
      columns: 2,
      links: departments.map((d) => ({
        to: `/doctors?khoa=${encodeURIComponent(d.name)}`,
        title: d.name,
        count: `${d.total} bác sĩ`,
      })),
      footer: { to: "/doctors", title: doctorTotal ? `Xem tất cả ${doctorTotal} bác sĩ` : "Xem tất cả bác sĩ" },
    },
  ];

  const countBySlug = new Map<string, number>();
  articles.forEach((a) => {
    const s = a.category?.slug;
    if (s) countBySlug.set(s, (countBySlug.get(s) ?? 0) + 1);
  });

  const roots = [...categories]
    .filter((c) => c.showInMenu !== false && c.active !== false)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  for (const root of roots) {
    const children = root.children.filter((c) => c.showInMenu);
    const slugs = new Set([root.slug, ...root.children.map((c) => c.slug)]);
    const inRoot = articles.filter((a) => a.category && slugs.has(a.category.slug));
    const footer = { to: `/chuyen-muc/${root.slug}`, title: `Xem chuyên mục ${root.name.toLowerCase()}` };

    if (children.length > 0) {
      sections.push({
        key: root.slug,
        label: root.name,
        links: children.map((c) => {
          const n = countBySlug.get(c.slug) ?? 0;
          return { to: `/chuyen-muc/${c.slug}`, title: c.name, count: n ? `${n} bài` : undefined };
        }),
        footer,
        featured: inRoot.find((a) => a.featured && a.coverImageUrl) ?? inRoot.find((a) => a.coverImageUrl),
      });
      continue;
    }

    const latest = inRoot.slice(0, NEWS_LIMIT).map((a) => ({
      to: `/bai-viet/${a.slug}`,
      title: a.title,
      sub: fmtDate(a.publishedAt),
    }));
    if (latest.length === 0 && root.slug === PROMO_SLUG) {
      sections.push({
        key: root.slug,
        label: root.name,
        links: OFFERS.map((o) => ({ to: "/#uu-dai", title: o.title, sub: o.desc })),
        footer: { to: "/#uu-dai", title: "Xem ưu đãi ở trang chủ" },
      });
      continue;
    }
    sections.push({
      key: root.slug,
      label: root.name,
      links: latest,
      footer,
      empty: "Chưa có bài trong chuyên mục này. Bài mới sẽ hiện ở đây khi phòng khám đăng.",
    });
  }
  return sections;
}

function useMenuSections() {
  const { data: categories } = usePublicCategories();
  const { data: articles } = usePublicArticles();
  const { data: doctors } = usePublicDoctors();
  return useMemo(
    () => buildSections(categories, articles, groupDepartments(doctors), doctors.length),
    [categories, articles, doctors],
  );
}

function PanelLinks({ section }: { section: MenuSection }) {
  return (
    <div className="min-w-0">
      {section.links.length === 0 && section.empty ? (
        <p className="px-3 py-2 text-[14px] text-muted">{section.empty}</p>
      ) : (
        <ul className={section.columns === 2 ? "grid grid-cols-2 gap-x-1" : "flex flex-col"}>
          {section.links.map((l) => (
            <li key={l.to + l.title}>
              <Link
                to={l.to}
                className="flex min-h-11 items-center justify-between gap-3 rounded-xl px-3 py-2 text-[15px] text-ink hover:bg-brand-soft hover:text-brand focus-visible:bg-brand-soft"
              >
                <span className="min-w-0">
                  <span className="block font-medium leading-snug">{l.title}</span>
                  {l.sub && <span className="mt-0.5 block text-[13px] leading-snug text-muted line-clamp-2">{l.sub}</span>}
                </span>
                {l.count && <span className="shrink-0 text-[13px] text-muted">{l.count}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-1.5 border-t border-line pt-1.5">
        <Link
          to={section.footer.to}
          className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-[15px] font-medium text-brand hover:bg-brand-soft"
        >
          {section.footer.title}
          <i className="ph-bold ph-arrow-right text-[14px]" aria-hidden />
        </Link>
      </div>
    </div>
  );
}

function MenuItem({ section, alignEnd }: { section: MenuSection; alignEnd: boolean }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelId = `mega-${section.key}`;
  const { pathname, search } = useLocation();

  // Đổi trang thì đóng bảng
  const routeKey = pathname + search;
  const [lastRoute, setLastRoute] = useState(routeKey);
  if (lastRoute !== routeKey) {
    setLastRoute(routeKey);
    setOpen(false);
  }

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const schedule = (next: boolean, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(next), delay);
  };

  const wide = !!section.featured;
  return (
    <div
      ref={wrapRef}
      className="relative flex h-full items-center"
      onPointerEnter={(e) => e.pointerType === "mouse" && schedule(true, OPEN_DELAY)}
      onPointerLeave={(e) => e.pointerType === "mouse" && schedule(false, CLOSE_DELAY)}
      onBlur={(e) => {
        if (!wrapRef.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpen(false);
          btnRef.current?.focus();
        }
      }}
    >
      <button
        ref={btnRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          window.clearTimeout(timer.current);
          setOpen((v) => !v);
        }}
        className={`flex h-11 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-[15px] font-medium transition-colors duration-150 xl:px-3.5 max-xl:px-2.5 ${
          open ? "bg-brand-soft text-brand" : "text-ink hover:text-brand"
        }`}
      >
        {section.label}
        <i
          className={`ph-bold ph-caret-down text-[12px] transition-transform duration-150 ${open ? "rotate-180 text-brand" : "text-muted"}`}
          aria-hidden
        />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className={`absolute top-[calc(100%-6px)] z-50 rounded-2xl border border-line bg-surface-raised p-3 shadow-[0_18px_40px_rgba(15,42,61,0.14)] mega-panel ${
          alignEnd ? "right-0" : "left-0"
        } ${wide ? "grid w-155 grid-cols-[1fr_250px] gap-3" : section.columns === 2 ? "w-155" : "w-95"}`}
      >
        <PanelLinks section={section} />
        {section.featured && (
          <Link
            to={`/bai-viet/${section.featured.slug}`}
            className="group flex flex-col overflow-hidden rounded-xl bg-surface"
          >
            <img
              src={section.featured.coverImageUrl}
              alt={section.featured.coverImageAlt ?? ""}
              className="min-h-37.5 w-full flex-1 object-cover"
              loading="lazy"
            />
            <span className="px-3.5 pt-3 pb-3.5 text-[13px] text-muted">
              Bài nổi bật
              <span className="mt-0.5 block text-[15px] font-medium leading-snug text-ink group-hover:text-brand">
                {section.featured.title}
              </span>
            </span>
          </Link>
        )}
      </div>
    </div>
  );
}

export default function MegaMenu() {
  const sections = useMenuSections();
  return (
    <nav aria-label="Menu chính" className="hidden h-full flex-1 items-center gap-0.5 lg:flex">
      {sections.map((s, i) => (
        <MenuItem key={s.key} section={s} alignEnd={i >= sections.length - 1 && i > 1} />
      ))}
      <Link
        to="/gioi-thieu"
        className="flex h-11 items-center whitespace-nowrap rounded-xl px-3.5 text-[15px] font-medium text-ink hover:text-brand max-xl:px-2.5"
      >
        Giới thiệu
      </Link>
    </nav>
  );
}

interface MobileMenuProps {
  isAuthenticated: boolean;
  onAccount: () => void;
  onRegister: () => void;
}

export function MobileMenu({ isAuthenticated, onAccount, onRegister }: MobileMenuProps) {
  const sections = useMenuSections();
  const row = "flex min-h-11 items-center rounded-xl px-3 hover:bg-brand-soft";
  return (
    <nav
      id="public-mobile-menu"
      aria-label="Menu chính"
      className="max-h-[calc(100vh-72px)] overflow-y-auto border-t border-line bg-surface-raised px-5 py-2 lg:hidden"
    >
      {sections.map((s) => (
        <details key={s.key} className="group border-b border-line">
          <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between font-medium text-ink [&::-webkit-details-marker]:hidden">
            {s.label}
            <i className="ph-bold ph-caret-down text-[14px] text-muted transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <ul className="pb-2 text-[15px] text-muted">
            {s.links.length === 0 && s.empty && <li className="px-3 py-2 text-[14px]">{s.empty}</li>}
            {s.links.map((l) => (
              <li key={l.to + l.title}>
                <Link to={l.to} className={row}>
                  {l.title}
                </Link>
              </li>
            ))}
            <li>
              <Link to={s.footer.to} className={`${row} font-medium text-brand`}>
                {s.footer.title}
              </Link>
            </li>
          </ul>
        </details>
      ))}
      <Link to="/gioi-thieu" className="flex min-h-13 items-center border-b border-line font-medium text-ink">
        Giới thiệu
      </Link>
      <div className="flex flex-col py-2">
        <button type="button" onClick={onAccount} className={`${row} w-full text-left font-medium text-brand`}>
          {isAuthenticated ? "Trang cá nhân" : "Đăng nhập"}
        </button>
        {!isAuthenticated && (
          <button type="button" onClick={onRegister} className={`${row} w-full text-left text-ink`}>
            Đăng ký
          </button>
        )}
      </div>
    </nav>
  );
}
