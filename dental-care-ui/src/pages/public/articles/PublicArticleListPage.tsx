// Trang công khai: tất cả bài viết (/bai-viet) và bài theo chuyên mục (/chuyen-muc/:slug).
// Chuyên mục cha hiện cả bài của chuyên mục con; số trang nằm trên URL (?trang=2) để chia sẻ được
import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import PublicHeader from "../../../components/layout/shared/PublicHeader";
import Footer from "../../../components/layout/shared/Footer";
import FloatingBookingButton from "../../../components/layout/shared/FloatingBookingButton";
import Pagination from "../../../components/ui/Pagination";
import { getPublicArticleCategories, getPublicArticleCategory, getPublicArticles } from "../../../api/publicArticleApi";
import type { Article, ArticleCategory } from "../../../types/article";
import type { PageResponse } from "../../../types/common";
import ArticleCard, { ArticleCardSkeleton } from "./ArticleCard";
import ArticleSeo from "./ArticleSeo";

const PAGE_SIZE = 12;

// Nút chọn chuyên mục dạng viên thuốc, cao tối thiểu 44px để dễ chạm
function chipClass(active: boolean) {
  return `inline-flex min-h-11 items-center whitespace-nowrap rounded-full border px-4 text-[14px] transition-colors duration-150 ${
    active ? "border-brand bg-brand text-on-brand" : "border-line bg-surface-raised text-ink hover:border-brand hover:text-brand"
  }`;
}

type LoadState = "loading" | "ready" | "not-found" | "error";

export default function PublicArticleListPage() {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(Number(searchParams.get("trang") ?? 1) || 1, 1) - 1;

  const [tree, setTree] = useState<ArticleCategory[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  // Kết quả gắn với khoá request; khoá đổi (đổi chuyên mục, đổi trang, tải lại) thì coi như đang tải
  const requestKey = `${slug ?? ""}|${page}|${reloadKey}`;
  const [loaded, setLoaded] = useState<{
    key: string;
    state: LoadState;
    category: ArticleCategory | null;
    result: PageResponse<Article> | null;
  }>({ key: "", state: "loading", category: null, result: null });
  const state: LoadState = loaded.key === requestKey ? loaded.state : "loading";
  const { category, result } = loaded;

  // Cây chuyên mục cho thanh chọn, chỉ tải một lần
  useEffect(() => {
    getPublicArticleCategories().then((res) => setTree(res.data.data ?? [])).catch(() => setTree([]));
  }, []);

  // Tải chuyên mục (nếu có) và trang bài tương ứng
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      slug ? getPublicArticleCategory(slug) : Promise.resolve(null),
      getPublicArticles({ category: slug, page, size: PAGE_SIZE }),
    ])
      .then(([cat, posts]) => {
        if (cancelled) return;
        setLoaded({ key: requestKey, state: "ready", category: cat ? cat.data.data : null, result: posts.data.data });
      })
      .catch((err) => {
        if (cancelled) return;
        const status = (err as { response?: { status?: number } })?.response?.status;
        setLoaded({ key: requestKey, state: status === 404 ? "not-found" : "error", category: null, result: null });
      });
    return () => { cancelled = true; };
  }, [slug, page, requestKey]);

  // Chuyên mục cha của chuyên mục đang xem, để hiện đường dẫn và danh mục con cùng cấp
  const parent = useMemo(
    () => (category?.parentId ? tree.find((r) => r.categoryId === category.parentId) ?? null : null),
    [tree, category],
  );
  const activeRootId = parent?.categoryId ?? category?.categoryId;
  const subCategories = parent?.children ?? category?.children ?? [];

  const goToPage = (next: number) => {
    const params = new URLSearchParams(searchParams);
    if (next > 0) params.set("trang", String(next + 1));
    else params.delete("trang");
    setSearchParams(params);
    window.scrollTo({ top: 0 });
  };

  // Bố cục tạp chí chỉ ở trang 1
  const content = result?.content ?? [];
  const lead = page === 0 && content.length > 0 ? content.find((a) => a.featured) ?? content[0] : null;
  const rest = lead ? content.filter((a) => a !== lead) : content;
  const side = lead ? rest.slice(0, 2) : [];
  const grid = lead ? rest.slice(2) : rest;

  const title = category ? category.name : "Bài viết";
  const description = category
    ? category.metaDescription || category.description || `Bài viết về ${category.name.toLowerCase()} từ đội ngũ bác sĩ AndySmile Dental.`
    : "Kiến thức nha khoa, tin phòng khám và ưu đãi từ AndySmile Dental.";

  if (state === "not-found") {
    return (
      <div className="min-h-screen bg-surface font-sans antialiased text-ink">
        <title>Không tìm thấy chuyên mục | AndySmile Dental</title>
        <meta name="robots" content="noindex" />
        <PublicHeader variant="default" />
        <main className="mx-auto max-w-3xl px-5 py-24 text-center">
          <h1 className="text-[32px] font-semibold">Không tìm thấy chuyên mục</h1>
          <p className="mt-3 text-muted">Chuyên mục có thể đã đổi tên hoặc tạm ẩn. Xem các bài viết mới nhất để tìm nội dung bạn cần.</p>
          <Link to="/bai-viet" className="btn btn-primary mt-6">Xem tất cả bài viết</Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface font-sans antialiased text-ink">
      <ArticleSeo
        title={category?.metaTitle || title}
        description={description}
        path={slug ? `/chuyen-muc/${slug}` : "/bai-viet"}
        noindex={category?.noindex || page > 0}
      />
      <PublicHeader variant="default" />

      <main className="mx-auto max-w-6xl px-5 sm:px-6 pt-8 pb-20">
        {/* Đầu trang gọn: đường dẫn, tiêu đề, mô tả và chip chuyên mục chung một khối, bỏ dải nền riêng */}
        <div className="mb-8">
          <nav aria-label="Đường dẫn" className="mb-3 text-[14px] text-muted">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li><Link to="/" className="hover:text-brand">Trang chủ</Link></li>
              <li aria-hidden>›</li>
              <li>{slug ? <Link to="/bai-viet" className="hover:text-brand">Bài viết</Link> : <span aria-current="page">Bài viết</span>}</li>
              {parent && (
                <>
                  <li aria-hidden>›</li>
                  <li><Link to={`/chuyen-muc/${parent.slug}`} className="hover:text-brand">{parent.name}</Link></li>
                </>
              )}
              {category && (
                <>
                  <li aria-hidden>›</li>
                  <li aria-current="page" className="text-ink">{category.name}</li>
                </>
              )}
            </ol>
          </nav>
          <h1 className="text-[32px] md:text-[40px] font-semibold leading-tight tracking-tight">{title}</h1>
          <p className="mt-2 max-w-2xl text-[16px] text-muted">{category?.description || description}</p>
        </div>

        {tree.length > 0 && (
          <nav aria-label="Chuyên mục" className="mb-10 space-y-3">
            <ul className="flex flex-wrap gap-2">
              <li>
                <Link to="/bai-viet" aria-current={!slug ? "page" : undefined}
                  className={chipClass(!slug)}>Tất cả</Link>
              </li>
              {tree.map((root) => (
                <li key={root.categoryId}>
                  <Link to={`/chuyen-muc/${root.slug}`} aria-current={root.categoryId === category?.categoryId ? "page" : undefined}
                    className={chipClass(root.categoryId === activeRootId)}>{root.name}</Link>
                </li>
              ))}
            </ul>
            {subCategories.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Chuyên mục con">
                {subCategories.map((c) => (
                  <li key={c.categoryId}>
                    <Link to={`/chuyen-muc/${c.slug}`} aria-current={c.categoryId === category?.categoryId ? "page" : undefined}
                      className={chipClass(c.categoryId === category?.categoryId)}>{c.name}</Link>
                  </li>
                ))}
              </ul>
            )}
          </nav>
        )}

        {state === "loading" ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Đang tải bài viết">
            {Array.from({ length: 6 }).map((_, i) => <ArticleCardSkeleton key={i} />)}
          </div>
        ) : state === "error" ? (
          <div className="card py-12 text-center" role="alert">
            <h2 className="text-[20px] font-semibold">Chưa tải được bài viết</h2>
            <p className="mt-2 text-muted">Kiểm tra kết nối mạng rồi thử lại.</p>
            <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="btn btn-primary mt-5">Tải lại</button>
          </div>
        ) : !result || result.content.length === 0 ? (
          <div className="card py-12 text-center">
            <h2 className="text-[20px] font-semibold">{category ? `Chưa có bài trong mục ${category.name}` : "Chưa có bài viết"}</h2>
            <p className="mt-2 text-muted">Bác sĩ của phòng khám đang chuẩn bị nội dung. Trong lúc chờ, bạn có thể đặt lịch để được tư vấn trực tiếp.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {category && <Link to="/bai-viet" className="btn btn-secondary">Xem tất cả bài viết</Link>}
              <Link to="/booking" className="btn btn-primary">Đặt lịch khám</Link>
            </div>
          </div>
        ) : (
          <>
            {/* Trang 1: bài ghim (hoặc bài mới nhất) dẫn đầu, hai bài kế bên cạnh; còn lại xếp lưới */}
            {lead && (
              <div className="mb-10 grid gap-6 lg:grid-cols-3">
                <div className={side.length > 0 ? "lg:col-span-2" : "lg:col-span-3"}>
                  <ArticleCard article={lead} variant="lead" />
                </div>
                {side.length > 0 && (
                  <div className="flex flex-col gap-2 lg:border-l lg:border-line lg:pl-4">
                    <h2 className="px-2 text-[14px] font-semibold text-muted">Mới đăng</h2>
                    {side.map((a) => <ArticleCard key={a.articleId} article={a} variant="compact" />)}
                  </div>
                )}
              </div>
            )}
            {grid.length > 0 && (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {grid.map((a) => <ArticleCard key={a.articleId} article={a} />)}
              </div>
            )}
            {result.totalPages > 1 && (
              <div className="mt-10">
                <Pagination
                  page={result.page}
                  totalPages={result.totalPages}
                  totalElements={result.totalElements}
                  itemLabel="bài viết"
                  pageSize={PAGE_SIZE}
                  onPageChange={goToPage}
                />
              </div>
            )}
          </>
        )}
      </main>

      <Footer />
      <FloatingBookingButton />
    </div>
  );
}
