// Dữ liệu công khai dùng chung cho header (menu xổ) và trang chủ: cây chuyên mục, bài đã đăng, danh sách bác sĩ.
// Mỗi loại chỉ tải một lần trong phiên và dùng lại khi chuyển trang, lỗi thì lần sau thử lại.
import { useEffect, useState } from "react";
import { getPublicArticleCategories, getPublicArticles } from "../../../api/publicArticleApi";
import { getFeaturedDoctors } from "../../../api/landingApi";
import type { Article, ArticleCategory } from "../../../types/article";
import type { StaffResponse } from "../../../types/doctor";

// Số bài tối đa lấy về để đếm bài theo chuyên mục và chọn bài nổi bật; đủ cho quy mô phòng khám
const ARTICLE_SAMPLE_SIZE = 60;

function cached<T>(load: () => Promise<T>, fallback: T) {
  let value: T | null = null;
  let pending: Promise<T> | null = null;
  const get = (): Promise<T> => {
    if (value !== null) return Promise.resolve(value);
    if (!pending) {
      pending = load()
        .then((v) => { value = v; return v; })
        .catch(() => { pending = null; return fallback; });
    }
    return pending;
  };
  const peek = () => value;
  return { get, peek };
}

const categoriesStore = cached<ArticleCategory[]>(
  () => getPublicArticleCategories().then((r) => r.data.data ?? []),
  [],
);
const articlesStore = cached<Article[]>(
  () => getPublicArticles({ page: 0, size: ARTICLE_SAMPLE_SIZE }).then((r) => r.data.data?.content ?? []),
  [],
);
const doctorsStore = cached<StaffResponse[]>(
  () => getFeaturedDoctors().then((r) => r.data.data ?? []),
  [],
);

function useStore<T>(store: { get: () => Promise<T>; peek: () => T | null }, fallback: T) {
  const [state, setState] = useState<{ data: T; loading: boolean }>(() => {
    const v = store.peek();
    return { data: v ?? fallback, loading: v === null };
  });
  useEffect(() => {
    if (!state.loading) return;
    let cancelled = false;
    store.get().then((data) => { if (!cancelled) setState({ data, loading: false }); });
    return () => { cancelled = true; };
    // Chỉ tải lần đầu; store tự giữ kết quả cho các lần sau
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return state;
}

const EMPTY_CATEGORIES: ArticleCategory[] = [];
const EMPTY_ARTICLES: Article[] = [];
const EMPTY_DOCTORS: StaffResponse[] = [];

export const usePublicCategories = () => useStore(categoriesStore, EMPTY_CATEGORIES);
export const usePublicArticles = () => useStore(articlesStore, EMPTY_ARTICLES);
export const usePublicDoctors = () => useStore(doctorsStore, EMPTY_DOCTORS);

// Khoa và số bác sĩ, sắp theo số bác sĩ giảm dần rồi theo tên
export function groupDepartments(doctors: StaffResponse[]) {
  const count = new Map<string, number>();
  doctors.forEach((d) => {
    if (d.departmentName) count.set(d.departmentName, (count.get(d.departmentName) ?? 0) + 1);
  });
  return [...count.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "vi"))
    .map(([name, total]) => ({ name, total }));
}
