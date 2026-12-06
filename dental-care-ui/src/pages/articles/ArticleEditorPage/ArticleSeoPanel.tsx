// Cột chính trang soạn bài, dưới tóm tắt: đường dẫn, tiêu đề SEO, mô tả SEO và bản xem trước kiểu Google
import type { ArticleType } from "../../../types/article";
import { META_DESCRIPTION_LIMIT, META_TITLE_LIMIT, type ArticleForm, type SetField } from "./articleEditorTypes";

interface ArticleSeoPanelProps {
  articleType: ArticleType;
  form: ArticleForm;
  readOnly: boolean;
  isAdmin: boolean;
  // Slug của bản đã đăng, để cảnh báo khi đổi
  publishedSlug?: string;
  setField: SetField;
}

function Counter({ value, limit }: { value: string; limit: number }) {
  const over = value.length > limit;
  return (
    <span className={`text-[12px] ${over ? "text-warning" : "text-muted"}`}>
      {value.length}/{limit}
    </span>
  );
}

export default function ArticleSeoPanel({ articleType, form, readOnly, isAdmin, publishedSlug, setField }: ArticleSeoPanelProps) {
  const prefix = articleType === "PAGE" ? "/trang/" : "/bai-viet/";
  const previewTitle = form.metaTitle.trim() || form.title.trim() || "Tiêu đề bài viết";
  const previewDesc = form.metaDescription.trim() || form.excerpt.trim() || "Mô tả ngắn hiện dưới tiêu đề trên Google.";
  const slugChanged = !!publishedSlug && form.slug.trim() !== "" && form.slug.trim() !== publishedSlug;

  return (
    <section className="card space-y-4" aria-labelledby="seo-title">
      <h2 id="seo-title" className="text-[16px] font-semibold text-ink">SEO</h2>

      <div>
        <label htmlFor="article-slug" className="form-label mb-1.5 block">Đường dẫn</label>
        <div className="flex items-center gap-1.5">
          <span className="text-[14px] text-muted whitespace-nowrap">{prefix}</span>
          <input
            id="article-slug"
            value={form.slug}
            onChange={(e) => setField("slug", e.target.value)}
            readOnly={readOnly}
            placeholder="tu-sinh-tu-tieu-de"
            className="form-input min-w-0"
          />
        </div>
        {slugChanged ? (
          <p className="mt-1 text-[12px] text-warning">Bài đã đăng, đổi đường dẫn làm link cũ trên Google và mạng xã hội bị lỗi.</p>
        ) : (
          <p className="mt-1 text-[12px] text-muted">Bỏ trống để tự sinh từ tiêu đề.</p>
        )}
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label htmlFor="article-meta-title" className="form-label">Tiêu đề SEO</label>
          <Counter value={form.metaTitle} limit={META_TITLE_LIMIT} />
        </div>
        <input
          id="article-meta-title"
          value={form.metaTitle}
          onChange={(e) => setField("metaTitle", e.target.value)}
          readOnly={readOnly}
          maxLength={255}
          placeholder="Bỏ trống thì dùng tiêu đề bài"
          className="form-input"
        />
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label htmlFor="article-meta-desc" className="form-label">Mô tả SEO</label>
          <Counter value={form.metaDescription} limit={META_DESCRIPTION_LIMIT} />
        </div>
        <textarea
          id="article-meta-desc"
          value={form.metaDescription}
          onChange={(e) => setField("metaDescription", e.target.value)}
          readOnly={readOnly}
          rows={3}
          maxLength={500}
          placeholder="Bỏ trống thì dùng tóm tắt"
          className="form-input resize-none"
        />
      </div>

      <div className="rounded-xl border border-line px-4 py-3" aria-label="Xem trước trên Google">
        <p className="text-[12px] text-muted truncate">andysmile.vn{prefix}{form.slug || "..."}</p>
        <p className="text-[16px] text-brand truncate">{previewTitle}</p>
        <p className="text-[12px] text-muted line-clamp-2">{previewDesc}</p>
      </div>

      <div>
        <label htmlFor="article-keyword" className="form-label mb-1.5 block">Từ khoá chính</label>
        <input
          id="article-keyword"
          value={form.focusKeyword}
          onChange={(e) => setField("focusKeyword", e.target.value)}
          readOnly={readOnly}
          maxLength={100}
          placeholder="Ví dụ: niềng răng trong suốt"
          className="form-input"
        />
      </div>

      {isAdmin && (
        <div className="space-y-1">
          <label className="flex items-center gap-2 min-h-11 text-[14px] text-ink cursor-pointer">
            <input type="checkbox" checked={form.noindex} disabled={readOnly}
              onChange={(e) => setField("noindex", e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" />
            Ẩn khỏi Google (noindex)
          </label>
          {articleType === "POST" && (
            <label className="flex items-center gap-2 min-h-11 text-[14px] text-ink cursor-pointer">
              <input type="checkbox" checked={form.featured} disabled={readOnly}
                onChange={(e) => setField("featured", e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" />
              Ghim làm bài nổi bật
            </label>
          )}
        </div>
      )}
    </section>
  );
}
