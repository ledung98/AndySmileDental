// Trang công khai: chi tiết bài viết (/bai-viet/:slug).
// Có mục lục dựng từ tiêu đề, tác giả và bác sĩ thẩm định, khối đặt lịch cuối bài, 3 bài cùng chuyên mục,
// thẻ SEO và dữ liệu cấu trúc schema.org Article (JSON-LD)
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import PublicHeader from "../../../components/layout/shared/PublicHeader";
import Footer from "../../../components/layout/shared/Footer";
import FloatingBookingButton from "../../../components/layout/shared/FloatingBookingButton";
import { getPublicArticle, recordArticleView } from "../../../api/publicArticleApi";
import type { Article, StaffBrief } from "../../../types/article";
import { formatDate } from "../../../utils/articleContent";
import { saveEarliestSlotDraft } from "../../patient/BookingFlowPage/earliestDoctorSlot";
import ArticleContent from "./ArticleContent";
import { buildHeadings, parseDoc, type TocItem } from "./articleDoc";
import ArticleCard from "./ArticleCard";
import ArticleSeo from "./ArticleSeo";

type LoadState = "loading" | "ready" | "not-found" | "error";

const STAFF_TYPE_DOCTOR = 1;

// Giờ trong DB là giờ Việt Nam không kèm múi giờ; JSON-LD cần ghi rõ +07:00
const withVnZone = (value?: string) => (value ? `${value.slice(0, 19)}+07:00` : undefined);

// Nút "Đặt lịch khám": bác sĩ thẩm định là bác sĩ thì chọn sẵn giờ gần nhất của bác sĩ đó rồi vào /booking ở bước xác nhận.
// Bác sĩ hết giờ trống trong 7 ngày hoặc không tải được lịch thì vào /booking với bác sĩ chọn sẵn; không phải bác sĩ thì về /booking chung.
function BookReviewerButton({ reviewer, className }: { reviewer?: StaffBrief | null; className: string }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  if (!reviewer || reviewer.staffType !== STAFF_TYPE_DOCTOR) {
    return <Link to="/booking" className={className}>Đặt lịch khám</Link>;
  }

  const handleClick = async () => {
    if (busy) return;
    setBusy(true);
    let saved = false;
    try {
      saved = await saveEarliestSlotDraft(reviewer.staffId, reviewer.fullName);
    } catch {
      // Không tải được lịch thì vẫn cho đặt lịch bình thường
    }
    navigate(saved ? "/booking" : `/booking?doctorId=${encodeURIComponent(reviewer.staffId)}`);
  };

  return (
    <button type="button" onClick={handleClick} disabled={busy} aria-busy={busy} className={className}>
      {busy ? "Đang chọn giờ gần nhất..." : "Đặt lịch khám"}
    </button>
  );
}

// Tên nhân viên, là bác sĩ có hồ sơ công khai thì thành link tới hồ sơ
function StaffName({ staff }: { staff: StaffBrief }) {
  if (staff.staffType === STAFF_TYPE_DOCTOR && staff.profileSlug) {
    return <Link to={`/doctors/${staff.profileSlug}`} className="font-medium text-ink hover:text-brand underline-offset-2 hover:underline">{staff.fullName}</Link>;
  }
  return <span className="font-medium text-ink">{staff.fullName}</span>;
}

// Mục lục; activeId là mục đang đọc (máy tính), được tô đậm và có vạch bên trái
function TableOfContents({ items, activeId, onNavigate }: { items: TocItem[]; activeId?: string | null; onNavigate?: () => void }) {
  return (
    <ol className="space-y-0.5 text-[14px]">
      {items.map((h) => {
        const active = h.id === activeId;
        return (
          <li key={h.id} className={h.level === 3 ? "pl-4" : ""}>
            <a href={`#${h.id}`} onClick={onNavigate} aria-current={active ? "location" : undefined}
              className={`block border-l-2 px-3 py-1.5 transition-colors duration-150 ${
                active ? "border-brand font-medium text-brand" : "border-transparent text-muted hover:text-ink"
              }`}>
              {h.text}
            </a>
          </li>
        );
      })}
    </ol>
  );
}

// Ảnh đại diện nhỏ của nhân viên, không có ảnh thì hiện chữ viết tắt
function StaffAvatar({ staff, size = "h-10 w-10" }: { staff: StaffBrief; size?: string }) {
  const initials = staff.fullName.split(" ").filter(Boolean).slice(-2).map((w) => w[0]).join("").toUpperCase();
  return staff.avatarUrl ? (
    <img src={staff.avatarUrl} alt="" className={`${size} shrink-0 rounded-full object-cover object-top`} />
  ) : (
    <span className={`${size} flex shrink-0 items-center justify-center rounded-full bg-brand-soft text-[13px] font-semibold text-brand`}>{initials}</span>
  );
}

// Dòng tác giả: ưu tiên bác sĩ thẩm định vì đó là điểm tin cậy của bài y khoa
function Byline({ article, updatedLater }: { article: Article; updatedLater: boolean }) {
  const { author, medicalReviewer: reviewer } = article;
  const samePerson = !!author && !!reviewer && author.staffId === reviewer.staffId;
  const lead = reviewer ?? author;
  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 border-y border-line py-4">
      {lead && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <StaffAvatar staff={lead} />
          <div className="whitespace-nowrap text-[14px] leading-snug">
            <p className="text-muted">
              {reviewer ? (samePerson ? "Viết và thẩm định bởi" : "Thẩm định y khoa bởi") : "Viết bởi"}
            </p>
            <p><StaffName staff={lead} /></p>
          </div>
          {reviewer && (
            <span className="badge badge-success inline-flex items-center gap-1">
              <i className="ph-bold ph-seal-check" aria-hidden />
              Đã thẩm định y khoa
            </span>
          )}
        </div>
      )}
      {author && reviewer && !samePerson && (
        <p className="text-[14px] text-muted">Viết bởi <StaffName staff={author} /></p>
      )}
      <p className="text-[14px] text-muted">
        <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
        {updatedLater && <> · Cập nhật <time dateTime={article.updatedAt}>{formatDate(article.updatedAt)}</time></>}
        {article.readingMinutes ? ` · ${article.readingMinutes} phút đọc` : ""}
      </p>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-12 animate-pulse" aria-busy="true" aria-label="Đang tải bài viết">
      <div className="h-4 w-48 rounded bg-surface-subtle" />
      <div className="mt-6 h-10 w-full rounded bg-surface-subtle" />
      <div className="mt-3 h-10 w-2/3 rounded bg-surface-subtle" />
      <div className="mt-8 aspect-[16/9] rounded-2xl bg-surface-subtle" />
      <div className="mt-8 space-y-3">
        {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-4 rounded bg-surface-subtle" />)}
      </div>
    </div>
  );
}

export default function PublicArticleDetailPage() {
  const { slug = "" } = useParams();
  const [reloadKey, setReloadKey] = useState(0);
  // Kết quả gắn với khoá request; khoá đổi (đổi bài, bấm tải lại) thì coi như đang tải
  const requestKey = `${slug}|${reloadKey}`;
  const [loaded, setLoaded] = useState<{ key: string; state: LoadState; article: Article | null }>(
    { key: "", state: "loading", article: null },
  );
  const state: LoadState = loaded.key === requestKey ? loaded.state : "loading";
  const article = loaded.key === requestKey ? loaded.article : null;
  const viewedRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getPublicArticle(slug)
      .then((res) => {
        if (cancelled) return;
        setLoaded({ key: requestKey, state: "ready", article: res.data.data });
        window.scrollTo({ top: 0 });
      })
      .catch((err) => {
        if (cancelled) return;
        const status = (err as { response?: { status?: number } })?.response?.status;
        setLoaded({ key: requestKey, state: status === 404 ? "not-found" : "error", article: null });
      });
    return () => { cancelled = true; };
  }, [slug, requestKey]);

  // Ghi một lượt xem mỗi bài mỗi lần mở trang; lỗi thì bỏ qua vì không ảnh hưởng người đọc
  useEffect(() => {
    if (state !== "ready" || !article || viewedRef.current === article.slug) return;
    viewedRef.current = article.slug;
    recordArticleView(article.slug).catch(() => undefined);
  }, [state, article]);

  const doc = useMemo(() => parseDoc(article?.contentJson), [article]);
  const headings = useMemo(() => buildHeadings(doc), [doc]);
  const tocItems = useMemo(() => headings.filter((h) => h.level === 2), [headings]);
  const [activeId, setActiveId] = useState<string | null>(null);

  // Đánh dấu mục đang đọc: tiêu đề cuối cùng đã cuộn qua vạch 30% chiều cao màn hình
  useEffect(() => {
    if (tocItems.length < 2) return;
    const targets = tocItems.map((h) => document.getElementById(h.id)).filter((el): el is HTMLElement => !!el);
    if (targets.length === 0) return;
    const onScroll = () => {
      const line = window.innerHeight * 0.3;
      let current: string | null = null;
      for (const el of targets) {
        if (el.getBoundingClientRect().top <= line) current = el.id;
      }
      setActiveId(current);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    const raf = requestAnimationFrame(onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [tocItems]);

  if (state === "loading") {
    return (
      <div className="min-h-screen bg-surface font-sans antialiased text-ink">
        <PublicHeader variant="default" />
        <DetailSkeleton />
      </div>
    );
  }

  if (state !== "ready" || !article) {
    const notFound = state === "not-found";
    return (
      <div className="min-h-screen bg-surface font-sans antialiased text-ink">
        <title>{notFound ? "Không tìm thấy bài viết | AndySmile Dental" : "AndySmile Dental"}</title>
        <meta name="robots" content="noindex" />
        <PublicHeader variant="default" />
        <main className="mx-auto max-w-3xl px-5 py-24 text-center" role={notFound ? undefined : "alert"}>
          <h1 className="text-[32px] font-semibold">{notFound ? "Không tìm thấy bài viết" : "Chưa tải được bài viết"}</h1>
          <p className="mt-3 text-muted">
            {notFound
              ? "Bài có thể đã được gỡ hoặc đổi đường dẫn. Xem các bài mới nhất để tìm nội dung bạn cần."
              : "Kiểm tra kết nối mạng rồi thử lại."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {!notFound && <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="btn btn-primary">Tải lại</button>}
            <Link to="/bai-viet" className={notFound ? "btn btn-primary" : "btn btn-secondary"}>Xem tất cả bài viết</Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const description = article.metaDescription || article.excerpt || "";
  const image = article.ogImageUrl || article.coverImageUrl;
  const updatedLater = article.updatedAt && article.publishedAt
    && new Date(article.updatedAt).getTime() - new Date(article.publishedAt).getTime() > 24 * 60 * 60 * 1000;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: description || undefined,
    image: image ? [image] : undefined,
    datePublished: withVnZone(article.publishedAt),
    dateModified: withVnZone(article.updatedAt ?? article.publishedAt),
    author: article.author ? { "@type": "Person", name: article.author.fullName } : { "@type": "Organization", name: "AndySmile Dental" },
    publisher: { "@type": "Organization", name: "AndySmile Dental" },
    mainEntityOfPage: `${window.location.origin}/bai-viet/${article.slug}`,
  };

  return (
    <div className="min-h-screen bg-surface font-sans antialiased text-ink">
      <ArticleSeo
        title={article.metaTitle || article.title}
        description={description}
        path={`/bai-viet/${article.slug}`}
        canonicalUrl={article.canonicalUrl}
        image={image}
        noindex={article.noindex}
        type="article"
      />
      {/* Chặn chuỗi </script> trong dữ liệu bằng cách đổi < thành \u003c */}
      <script type="application/ld+json">{JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>
      <PublicHeader variant="default" />

      <main className="mx-auto max-w-6xl px-5 sm:px-6 py-10">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-16">
          <article className="min-w-0 max-w-[720px]">
            <nav aria-label="Đường dẫn" className="text-[14px] text-muted">
              <ol className="flex flex-wrap items-center gap-1.5">
                <li><Link to="/" className="hover:text-brand">Trang chủ</Link></li>
                <li aria-hidden>›</li>
                <li><Link to="/bai-viet" className="hover:text-brand">Bài viết</Link></li>
                {article.category && (
                  <>
                    <li aria-hidden>›</li>
                    <li><Link to={`/chuyen-muc/${article.category.slug}`} className="hover:text-brand">{article.category.name}</Link></li>
                  </>
                )}
              </ol>
            </nav>

            <header className="mt-6">
              {article.category && (
                <Link to={`/chuyen-muc/${article.category.slug}`} className="text-[14px] font-medium text-brand hover:underline">
                  {article.category.name}
                </Link>
              )}
              <h1 className="mt-2 text-[32px] md:text-[40px] font-semibold leading-tight tracking-tight">{article.title}</h1>
              {article.excerpt && <p className="mt-4 text-[20px] leading-8 text-muted">{article.excerpt}</p>}

              <Byline article={article} updatedLater={!!updatedLater} />
            </header>

            {article.coverImageUrl && (
              <img
                src={article.coverImageUrl}
                alt={article.coverImageAlt ?? ""}
                className="mt-8 aspect-[16/9] w-full rounded-2xl border border-line object-cover"
                fetchPriority="high"
              />
            )}

            {tocItems.length >= 2 && (
              <details className="mt-8 rounded-2xl border border-line bg-surface-raised px-4 py-3 lg:hidden">
                <summary className="cursor-pointer min-h-11 flex items-center text-[16px] font-semibold">Trong bài này</summary>
                <div className="mt-2"><TableOfContents items={tocItems} /></div>
              </details>
            )}

            <ArticleContent doc={doc} headings={headings} className="mt-8" />

            <p className="mt-10 border-t border-line pt-4 text-[13px] leading-relaxed text-muted">
              Thông tin trong bài chỉ mang tính tham khảo, không thay thế cho việc khám và tư vấn trực tiếp với bác sĩ.
            </p>

            <section aria-labelledby="cta-title" className="mt-8 rounded-2xl border border-brand/15 bg-brand-soft p-6 md:p-8">
              <h2 id="cta-title" className="text-[24px] font-semibold leading-8">Cần bác sĩ kiểm tra cho bạn?</h2>
              <p className="mt-2 text-[16px] text-muted">
                Mỗi trường hợp răng miệng một khác. Đặt lịch để bác sĩ AndySmile khám và tư vấn phương án phù hợp.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <BookReviewerButton reviewer={article.medicalReviewer} className="btn btn-primary" />
                <Link to="/doctors" className="btn btn-secondary">Xem đội ngũ bác sĩ</Link>
              </div>
            </section>
          </article>

          {/* Cột phải trên máy tính: mục lục có đánh dấu mục đang đọc, thẻ bác sĩ thẩm định và nút đặt lịch */}
          <aside className="hidden lg:block" aria-label="Thông tin bài viết">
            <div className="sticky top-24 space-y-8">
              {tocItems.length >= 2 && (
                <nav aria-label="Mục lục">
                  <p className="mb-2 px-3 text-[14px] font-semibold text-ink">Trong bài này</p>
                  <TableOfContents items={tocItems} activeId={activeId} />
                </nav>
              )}
              {article.medicalReviewer && (
                <div className="rounded-2xl border border-line bg-surface-raised p-4">
                  <p className="text-[13px] text-muted">Bác sĩ thẩm định</p>
                  <div className="mt-3 flex items-center gap-3">
                    <StaffAvatar staff={article.medicalReviewer} size="h-12 w-12" />
                    <div className="min-w-0 text-[14px] leading-snug">
                      <p><StaffName staff={article.medicalReviewer} /></p>
                      {article.medicalReviewer.specialization && (
                        <p className="mt-0.5 line-clamp-2 text-[13px] text-muted">{article.medicalReviewer.specialization}</p>
                      )}
                    </div>
                  </div>
                  <BookReviewerButton reviewer={article.medicalReviewer} className="btn btn-primary mt-4 w-full" />
                </div>
              )}
            </div>
          </aside>
        </div>

        {article.related && article.related.length > 0 && (
          <section aria-labelledby="related-title" className="mt-16 border-t border-line pt-10">
            <h2 id="related-title" className="text-[24px] font-semibold">Bài cùng chuyên mục</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {article.related.map((a) => <ArticleCard key={a.articleId} article={a} />)}
            </div>
          </section>
        )}
      </main>

      <Footer />
      <FloatingBookingButton />
    </div>
  );
}
