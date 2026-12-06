// Trang danh sách bài viết dùng chung cho Admin và lễ tân. Lễ tân chỉ thấy bài mình soạn (Backend lọc)
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { getStaffArticleCategories, searchStaffArticles } from "../../api/articleApi";
import { getErrorMessage } from "../../utils/errorUtils";
import useAutoLoad from "../../hooks/useAutoLoad";
import PageHeader from "../../components/ui/PageHeader";
import FilterBar from "../../components/ui/FilterBar";
import Pagination from "../../components/ui/Pagination";
import ArticleTable from "./ArticleListPage/ArticleTable";
import { useArticleBasePath } from "./articleUtils";
import type { Article, ArticleCategory, ArticleStatus, ArticleType } from "../../types/article";

const STATUS_TABS: { value: "" | ArticleStatus; label: string }[] = [
  { value: "", label: "Tất cả" },
  { value: "DRAFT", label: "Nháp" },
  { value: "PENDING_REVIEW", label: "Chờ duyệt" },
  { value: "PUBLISHED", label: "Đã đăng" },
  { value: "HIDDEN", label: "Đã ẩn" },
];

const PAGE_SIZE = 20;

export default function ArticleListPage() {
  const { base, isAdmin } = useArticleBasePath();
  const [searchParams, setSearchParams] = useSearchParams();
  const status = (searchParams.get("status") ?? "") as "" | ArticleStatus;
  const type = (searchParams.get("type") ?? "") as "" | ArticleType;
  const categoryId = searchParams.get("categoryId") ?? "";
  const keyword = searchParams.get("keyword") ?? "";
  const page = Number(searchParams.get("page") ?? 0);

  const [localKeyword, setLocalKeyword] = useState(keyword);
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<ArticleCategory[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);

  // Đổi một hoặc nhiều tham số lọc trên URL; đổi bộ lọc thì về trang đầu
  const updateParams = useCallback((updates: Record<string, string>, resetPage = true) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries(updates).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
      if (resetPage) next.delete("page");
      return next;
    });
  }, [setSearchParams]);

  // Gõ tìm kiếm: chờ 400ms rồi mới đưa vào URL để không gọi API mỗi phím
  useEffect(() => {
    const timer = setTimeout(() => {
      if (localKeyword !== keyword) updateParams({ keyword: localKeyword });
    }, 400);
    return () => clearTimeout(timer);
  }, [localKeyword, keyword, updateParams]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await searchStaffArticles({
        status: status || undefined,
        type: type || undefined,
        categoryId: categoryId || undefined,
        keyword: keyword || undefined,
        page,
        size: PAGE_SIZE,
      });
      const data = res.data.data;
      setArticles(data.content);
      setTotalPages(data.totalPages);
      setTotalElements(data.totalElements);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không tải được danh sách bài viết"));
    } finally {
      setLoading(false);
    }
  }, [status, type, categoryId, keyword, page]);

  useAutoLoad(load);

  // Danh mục cho bộ lọc, tải một lần
  const loadCategories = useCallback(async () => {
    try {
      setCategories((await getStaffArticleCategories()).data.data);
    } catch {
      // Bộ lọc danh mục là phụ, lỗi thì bỏ qua để bảng vẫn dùng được
    }
  }, []);
  useAutoLoad(loadCategories);

  const filtered = !!(status || type || categoryId || keyword);
  const clearFilters = () => {
    setLocalKeyword("");
    setSearchParams(new URLSearchParams());
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      <PageHeader
        breadcrumb={[{ label: isAdmin ? "Quản trị" : "Lễ tân" }, { label: "Bài viết" }]}
        title="Bài viết"
        subtitle={isAdmin
          ? "Soạn, duyệt và đăng bài kiến thức nha khoa, tin phòng khám, trang tĩnh."
          : "Soạn bài và gửi Admin duyệt. Bài bị trả về sẽ có ghi chú trong trang soạn."}
        action={
          <div className="flex flex-col-reverse items-end gap-2 sm:flex-row">
            {isAdmin && (
              <Link to={`${base}/articles/new?type=PAGE`} className="btn btn-secondary">Tạo trang tĩnh</Link>
            )}
            <Link to={`${base}/articles/new`} className="btn btn-primary">Viết bài mới</Link>
          </div>
        }
      />

      <div role="tablist" aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-2">
        {STATUS_TABS.map((t) => (
          <button
            key={t.value || "all"}
            type="button"
            role="tab"
            aria-selected={status === t.value}
            onClick={() => updateParams({ status: t.value })}
            className={`min-h-11 rounded-xl px-4 text-[14px] font-medium border transition-colors duration-150 ${
              status === t.value
                ? "bg-brand-soft text-brand border-brand/30"
                : "bg-surface-raised text-muted border-line hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <FilterBar>
        <label htmlFor="article-search" className="sr-only">Tìm theo tiêu đề</label>
        <input
          id="article-search"
          value={localKeyword}
          onChange={(e) => setLocalKeyword(e.target.value)}
          placeholder="Tìm theo tiêu đề"
          className="form-input sm:w-72!"
        />
        <label htmlFor="article-category" className="sr-only">Danh mục</label>
        <select
          id="article-category"
          value={categoryId}
          onChange={(e) => updateParams({ categoryId: e.target.value })}
          className="form-input sm:w-56!"
        >
          <option value="">Mọi danh mục</option>
          {categories.map((root) => (
            <optgroup key={root.categoryId} label={root.name}>
              <option value={root.categoryId}>{root.name}</option>
              {root.children.map((c) => (
                <option key={c.categoryId} value={c.categoryId}>{`${root.name} / ${c.name}`}</option>
              ))}
            </optgroup>
          ))}
        </select>
        {isAdmin && (
          <>
            <label htmlFor="article-type" className="sr-only">Loại</label>
            <select
              id="article-type"
              value={type}
              onChange={(e) => updateParams({ type: e.target.value })}
              className="form-input sm:w-44!"
            >
              <option value="">Bài viết và trang</option>
              <option value="POST">Chỉ bài viết</option>
              <option value="PAGE">Chỉ trang tĩnh</option>
            </select>
          </>
        )}
      </FilterBar>

      <div className="card p-0 overflow-hidden">
        <ArticleTable
          articles={articles}
          loading={loading}
          base={base}
          isAdmin={isAdmin}
          filtered={filtered}
          onClearFilters={clearFilters}
        />
        <div className="px-4 py-4 border-t border-line">
          <Pagination
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            itemLabel="bài viết"
            pageSize={PAGE_SIZE}
            onPageChange={(p) => updateParams({ page: String(p) }, false)}
          />
        </div>
      </div>
    </div>
  );
}
