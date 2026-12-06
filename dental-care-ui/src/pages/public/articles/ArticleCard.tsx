// Thẻ bài viết dùng ở danh sách, trang chuyên mục và mục bài liên quan.
// Ba kiểu: "default" cho lưới, "lead" cho bài dẫn đầu trang 1, "compact" cho cột bài phụ cạnh bài dẫn.
// Bài không có ảnh bìa hiện thành thẻ chữ trên nền nhạt, không để ô ảnh xám rỗng.
import { Link } from "react-router-dom";
import type { Article } from "../../../types/article";
import { formatDate } from "../../../utils/articleContent";

type Variant = "default" | "lead" | "compact";

function Meta({ article }: { article: Article }) {
  return (
    <p className="text-[13px] text-muted">
      {formatDate(article.publishedAt)}
      {article.readingMinutes ? ` · ${article.readingMinutes} phút đọc` : ""}
    </p>
  );
}

function CategoryLink({ article }: { article: Article }) {
  if (!article.category) return null;
  return (
    <Link to={`/chuyen-muc/${article.category.slug}`} className="relative z-10 self-start text-[13px] font-medium text-brand hover:underline">
      {article.category.name}
    </Link>
  );
}

function Cover({ article, className }: { article: Article; className: string }) {
  return (
    <div className={`overflow-hidden bg-surface-subtle ${className}`}>
      <img
        src={article.coverImageUrl}
        alt=""
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}

export default function ArticleCard({ article, variant = "default" }: { article: Article; variant?: Variant }) {
  const href = `/bai-viet/${article.slug}`;
  const hasCover = !!article.coverImageUrl;
  // Cả thẻ bấm được nhờ lớp phủ của link tiêu đề; link chuyên mục nằm trên lớp phủ (z-10)
  const titleLink = (
    <Link to={href} className="after:absolute after:inset-0 after:content-[''] hover:text-brand focus-visible:text-brand">
      {article.title}
    </Link>
  );

  if (variant === "compact") {
    return (
      <article className="group relative flex gap-4 rounded-2xl p-2 transition-colors hover:bg-surface-subtle">
        {hasCover && <Cover article={article} className="aspect-[4/3] w-28 shrink-0 rounded-xl" />}
        <div className="flex min-w-0 flex-col gap-1">
          <CategoryLink article={article} />
          <h3 className="line-clamp-3 text-[16px] font-semibold leading-snug text-ink">{titleLink}</h3>
          <Meta article={article} />
        </div>
      </article>
    );
  }

  if (variant === "lead") {
    return (
      <article
        className={`group relative grid overflow-hidden rounded-[20px] border ${
          hasCover ? "border-line bg-surface-raised md:grid-cols-2" : "border-brand/15 bg-brand-soft"
        }`}
      >
        {hasCover && <Cover article={article} className="aspect-[4/3] md:aspect-auto md:h-full md:min-h-80" />}
        <div className={`flex flex-col gap-3 p-6 ${hasCover ? "md:p-8" : "md:p-10"}`}>
          <CategoryLink article={article} />
          <h2 className={`font-semibold leading-tight tracking-tight text-ink ${hasCover ? "text-[26px] md:text-[30px]" : "text-[28px] md:text-[36px] max-w-[22ch]"}`}>
            {titleLink}
          </h2>
          {article.excerpt && <p className="line-clamp-4 max-w-[60ch] text-[16px] leading-relaxed text-muted">{article.excerpt}</p>}
          <div className="mt-auto pt-2"><Meta article={article} /></div>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`group relative flex flex-col overflow-hidden rounded-[20px] border ${
        hasCover ? "border-line bg-surface-raised" : "border-brand/15 bg-brand-soft"
      }`}
    >
      {hasCover && <Cover article={article} className="aspect-[16/9]" />}
      <div className="flex flex-1 flex-col gap-2 p-5">
        <CategoryLink article={article} />
        <h3 className={`font-semibold leading-snug text-ink ${hasCover ? "text-[19px]" : "text-[22px]"}`}>{titleLink}</h3>
        {article.excerpt && <p className="line-clamp-3 text-[14px] leading-6 text-muted">{article.excerpt}</p>}
        <div className="mt-auto pt-2"><Meta article={article} /></div>
      </div>
    </article>
  );
}

export function ArticleCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-[20px] border border-line animate-pulse" aria-hidden>
      <div className="aspect-[16/9] bg-surface-subtle" />
      <div className="space-y-3 p-5">
        <div className="h-3 w-20 rounded bg-surface-subtle" />
        <div className="h-5 w-4/5 rounded bg-surface-subtle" />
        <div className="h-3 w-full rounded bg-surface-subtle" />
        <div className="h-3 w-2/3 rounded bg-surface-subtle" />
      </div>
    </div>
  );
}
