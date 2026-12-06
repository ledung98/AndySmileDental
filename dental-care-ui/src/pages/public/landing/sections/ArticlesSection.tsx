// ── ArticlesSection — Kiến thức nha khoa ──
// Ba bài mới nhất: một bài dẫn (ưu tiên bài nổi bật) và cột phải hai bài nhỏ,
// cùng bố cục đầu trang /bai-viet để người xem bấm sang thấy quen.
// Chưa có bài nào hoặc lỗi API thì ẩn cả section, không để ô trống trên trang chủ.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getPublicArticles } from "../../../../api/publicArticleApi";
import type { Article } from "../../../../types/article";
import ArticleCard from "../../articles/ArticleCard";
import Reveal from "../components/Reveal";

const LIMIT = 3;

export default function ArticlesSection() {
  // null: đang tải; mảng rỗng: không có bài hoặc lỗi
  const [articles, setArticles] = useState<Article[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    getPublicArticles({ page: 0, size: LIMIT + 3 })
      .then((res) => {
        if (!cancelled) setArticles(res.data.data?.content ?? []);
      })
      .catch(() => {
        if (!cancelled) setArticles([]);
      });
    return () => { cancelled = true; };
  }, []);

  if (articles !== null && articles.length === 0) return null;

  const lead = articles ? articles.find((a) => a.featured) ?? articles[0] : null;
  const rest = articles ? articles.filter((a) => a !== lead).slice(0, LIMIT - 1) : [];

  return (
    <section id="kien-thuc" aria-labelledby="kien-thuc-heading" className="relative">
      <div className="max-w-6xl mx-auto px-5 py-16 md:py-24">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="kien-thuc-heading" className="text-3xl md:text-4xl font-semibold tracking-tight text-ink">
              Kiến thức nha khoa
            </h2>
            <p className="mt-2 max-w-xl text-[16px] text-muted">
              Bài viết do bác sĩ phòng khám biên soạn và thẩm định, giúp bạn hiểu trước khi điều trị.
            </p>
          </div>
          <Link
            to="/bai-viet"
            className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-medium text-brand hover:underline"
          >
            Xem tất cả bài viết
            <i className="ph-bold ph-arrow-right text-sm" aria-hidden="true" />
          </Link>
        </Reveal>

        {articles === null ? (
          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]" aria-busy="true" aria-label="Đang tải bài viết">
            <div className="h-80 rounded-[20px] bg-surface-subtle animate-pulse" />
            <div className="space-y-4">
              <div className="h-28 rounded-2xl bg-surface-subtle animate-pulse" />
              <div className="h-28 rounded-2xl bg-surface-subtle animate-pulse" />
            </div>
          </div>
        ) : (
          // Chỉ có một bài thì bài dẫn chiếm cả hàng, không để cột phải trống
          <Reveal className={`mt-8 grid gap-6 lg:items-start ${rest.length > 0 ? "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]" : ""}`}>
            {lead && <ArticleCard article={lead} variant="lead" />}
            {rest.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="px-2 text-[13px] font-medium text-muted">Mới đăng</p>
                {rest.map((a) => (
                  <ArticleCard key={a.articleId} article={a} variant="compact" />
                ))}
              </div>
            )}
          </Reveal>
        )}
      </div>
    </section>
  );
}
