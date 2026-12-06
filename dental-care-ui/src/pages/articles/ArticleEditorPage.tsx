// Trang soạn bài viết và trang tĩnh, dùng chung cho Admin và lễ tân.
// Lễ tân: viết Nháp rồi gửi duyệt, khoá sửa khi bài đã gửi. Admin: đăng, hẹn giờ, ẩn, trả bài, xoá.
// Nội dung soạn bằng TipTap, lưu dạng JSON; mỗi lần lưu gửi kèm version để chặn ghi đè (409)
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { Editor } from "@tiptap/react";
import { toast } from "sonner";
import PageHeader from "../../components/ui/PageHeader";
import ConfirmModal from "../../components/shared/ConfirmModal";
import {
  createArticle, deleteArticle, getArticleAuthors, getStaffArticle, getStaffArticleCategories,
  hideArticle, publishArticle, rejectArticle, submitArticle, updateArticle,
} from "../../api/articleApi";
import { getErrorMessage } from "../../utils/errorUtils";
import type { Article, ArticleCategory, ArticleType, SaveArticleRequest, StaffBrief } from "../../types/article";
import { useArticleBasePath } from "./articleUtils";
import ArticleRichEditor from "./ArticleEditorPage/ArticleRichEditor";
import ArticlePublishPanel, { type EditorAction } from "./ArticleEditorPage/ArticlePublishPanel";
import ArticleMetaPanel from "./ArticleEditorPage/ArticleMetaPanel";
import ArticleExcerptPanel from "./ArticleEditorPage/ArticleExcerptPanel";
import ArticleSeoPanel from "./ArticleEditorPage/ArticleSeoPanel";
import RejectArticleModal from "./ArticleEditorPage/RejectArticleModal";
import { EMPTY_FORM, type ArticleForm, type FormErrors, type SetField } from "./ArticleEditorPage/articleEditorTypes";

// Đổ dữ liệu bài từ Backend vào form
function toForm(a: Article): ArticleForm {
  return {
    title: a.title ?? "",
    slug: a.slug ?? "",
    excerpt: a.excerpt ?? "",
    categoryId: a.category?.categoryId ?? "",
    authorStaffId: a.author?.staffId ?? "",
    medicalReviewerStaffId: a.medicalReviewer?.staffId ?? "",
    coverImageUrl: a.coverImageUrl ?? "",
    coverImageAlt: a.coverImageAlt ?? "",
    metaTitle: a.metaTitle ?? "",
    metaDescription: a.metaDescription ?? "",
    focusKeyword: a.focusKeyword ?? "",
    noindex: a.noindex ?? false,
    featured: a.featured ?? false,
  };
}

const blank = (v: string) => v.trim() || undefined;

export default function ArticleEditorPage() {
  const { articleId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { base, isAdmin } = useArticleBasePath();

  const [article, setArticle] = useState<Article | null>(null);
  const [form, setForm] = useState<ArticleForm>(EMPTY_FORM);
  const [initialContent, setInitialContent] = useState<object | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [categories, setCategories] = useState<ArticleCategory[]>([]);
  const [staff, setStaff] = useState<StaffBrief[]>([]);
  const [loading, setLoading] = useState(!!articleId);
  const [loadError, setLoadError] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<EditorAction | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const editorRef = useRef<Editor | null>(null);
  // Id bài đang có trong form; tạo xong đổi URL sang id mới thì không tải lại, giữ nguyên trình soạn
  const loadedIdRef = useRef<string | null>(null);
  const [editorKey, setEditorKey] = useState("new");
  const titleRef = useRef<HTMLInputElement>(null);

  // Trang tĩnh chỉ Admin tạo được; lễ tân luôn tạo bài viết
  const articleType: ArticleType = article?.articleType
    ?? (isAdmin && searchParams.get("type") === "PAGE" ? "PAGE" : "POST");
  const status = article?.status ?? "DRAFT";
  const readOnly = !isAdmin && status !== "DRAFT";
  const listPath = `${base}/articles`;
  const typeLabel = articleType === "PAGE" ? "trang" : "bài";

  // Danh mục và danh sách nhân viên cho các ô chọn
  useEffect(() => {
    getStaffArticleCategories()
      .then((res) => setCategories(res.data.data ?? []))
      .catch(() => toast.error("Không tải được danh mục, thử tải lại trang"));
    getArticleAuthors()
      .then((res) => setStaff(res.data.data ?? []))
      .catch(() => toast.error("Không tải được danh sách nhân viên, thử tải lại trang"));
  }, []);

  // Tải bài khi sửa; trang mới thì bắt đầu với form rỗng
  useEffect(() => {
    if (!articleId || loadedIdRef.current === articleId) return;
    let cancelled = false;
    setLoading(true);
    getStaffArticle(articleId)
      .then((res) => {
        if (cancelled) return;
        const a = res.data.data;
        loadedIdRef.current = a.articleId;
        setEditorKey(a.articleId);
        setArticle(a);
        setForm(toForm(a));
        try {
          setInitialContent(a.contentJson ? JSON.parse(a.contentJson) : null);
        } catch {
          setInitialContent(null);
        }
        setDirty(false);
      })
      .catch((err) => { if (!cancelled) setLoadError(getErrorMessage(err, "Không tải được bài viết")); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [articleId]);

  // Nhắc trước khi đóng tab khi còn thay đổi chưa lưu
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const setField: SetField = useCallback((key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setDirty(true);
    setErrors((e) => (key in e ? { ...e, [key]: undefined } : e));
  }, []);

  const markDirty = useCallback(() => {
    setDirty(true);
    setErrors((e) => (e.content ? { ...e, content: undefined } : e));
  }, []);
  const handleEditorReady = useCallback((editor: Editor) => { editorRef.current = editor; }, []);

  const validateTitle = (value: string) => {
    const message = value.trim() ? "" : `Nhập tiêu đề ${typeLabel}`;
    setErrors((e) => ({ ...e, title: message || undefined }));
    return !message;
  };

  const validateAlt = () => {
    const message = form.coverImageUrl && !form.coverImageAlt.trim() ? "Mô tả ngắn ảnh bìa cho người khiếm thị và Google" : "";
    setErrors((e) => ({ ...e, coverImageAlt: message || undefined }));
    return !message;
  };

  // Kiểm thêm điều kiện để gửi duyệt hoặc đăng, giống ensureReadyToPublish ở Backend
  const validateForRelease = () => {
    const next: FormErrors = {};
    if (!editorRef.current || editorRef.current.getText().trim() === "") next.content = "Viết nội dung trước khi gửi duyệt hoặc đăng";
    if (articleType === "POST" && !form.categoryId) next.categoryId = "Chọn danh mục để bài hiện đúng chuyên mục";
    if (form.coverImageUrl && !form.coverImageAlt.trim()) next.coverImageAlt = "Mô tả ngắn ảnh bìa cho người khiếm thị và Google";
    setErrors((e) => ({ ...e, ...next }));
    if (Object.keys(next).length > 0) {
      toast.error(next.content ?? next.categoryId ?? next.coverImageAlt ?? "");
      return false;
    }
    return true;
  };

  const handleError = (err: unknown, fallback: string) => {
    const status409 = (err as { response?: { status?: number } })?.response?.status === 409;
    toast.error(getErrorMessage(err, fallback), status409 ? { duration: 8000 } : undefined);
  };

  // Lưu bài: tạo mới hoặc cập nhật. Trả về bài sau khi lưu, null nếu lỗi
  const save = async (): Promise<Article | null> => {
    if (!validateTitle(form.title)) {
      titleRef.current?.focus();
      return null;
    }
    if (!validateAlt()) return null;
    const payload: SaveArticleRequest = {
      articleType,
      title: form.title.trim(),
      slug: blank(form.slug),
      excerpt: blank(form.excerpt),
      contentJson: JSON.stringify(editorRef.current?.getJSON() ?? { type: "doc", content: [] }),
      categoryId: articleType === "POST" ? form.categoryId || undefined : undefined,
      authorStaffId: form.authorStaffId || undefined,
      medicalReviewerStaffId: articleType === "POST" ? form.medicalReviewerStaffId || undefined : undefined,
      coverImageUrl: blank(form.coverImageUrl),
      coverImageAlt: blank(form.coverImageAlt),
      metaTitle: blank(form.metaTitle),
      metaDescription: blank(form.metaDescription),
      focusKeyword: blank(form.focusKeyword),
      ogImageUrl: article?.ogImageUrl,
      canonicalUrl: article?.canonicalUrl,
      noindex: form.noindex,
      featured: form.featured,
      version: article?.version,
    };
    const res = article ? await updateArticle(article.articleId, payload) : await createArticle(payload);
    const saved = res.data.data;
    loadedIdRef.current = saved.articleId;
    setArticle(saved);
    setForm(toForm(saved));
    setDirty(false);
    if (!article) navigate(`${base}/articles/${saved.articleId}`, { replace: true });
    return saved;
  };

  const run = async (action: EditorAction, task: () => Promise<void>, fallback: string) => {
    setBusy(action);
    try {
      await task();
    } catch (err) {
      handleError(err, fallback);
    } finally {
      setBusy(null);
    }
  };

  const handleSave = () => run("save", async () => {
    const saved = await save();
    if (saved) toast.success(article ? "Đã lưu thay đổi" : `Đã lưu nháp ${typeLabel}`);
  }, "Không lưu được, thử lại sau");

  const handleSubmit = () => {
    if (!validateTitle(form.title) || !validateForRelease()) return;
    void run("submit", async () => {
      const saved = await save();
      if (!saved) return;
      const res = await submitArticle(saved.articleId);
      setArticle(res.data.data);
      toast.success("Đã gửi bài cho Admin duyệt");
    }, "Không gửi duyệt được, thử lại sau");
  };

  const handlePublish = (publishAt?: string) => {
    if (!validateTitle(form.title) || !validateForRelease()) return;
    void run("publish", async () => {
      const saved = dirty || !article ? await save() : article;
      if (!saved) return;
      const res = await publishArticle(saved.articleId, publishAt);
      setArticle(res.data.data);
      toast.success(publishAt ? "Đã hẹn giờ đăng" : `Đã đăng ${typeLabel}`);
    }, "Không đăng được, thử lại sau");
  };

  const handleHide = () => {
    if (!article) return;
    void run("hide", async () => {
      const res = await hideArticle(article.articleId);
      setArticle(res.data.data);
      toast.success(`Đã ẩn ${typeLabel} khỏi trang công khai`);
    }, "Không ẩn được, thử lại sau");
  };

  const handleReject = (note: string) => {
    if (!article) return;
    void run("reject", async () => {
      const res = await rejectArticle(article.articleId, note);
      setArticle(res.data.data);
      setRejectOpen(false);
      toast.success("Đã trả bài về Nháp kèm lý do");
    }, "Không trả bài được, thử lại sau");
  };

  const handleDelete = () => {
    if (!article) return;
    void run("delete", async () => {
      await deleteArticle(article.articleId);
      setDirty(false);
      toast.success(`Đã xoá ${typeLabel} "${article.title}"`);
      navigate(listPath, { replace: true });
    }, "Không xoá được, thử lại sau");
  };

  const pageTitle = useMemo(() => {
    if (!articleId) return articleType === "PAGE" ? "Tạo trang tĩnh" : "Viết bài mới";
    return articleType === "PAGE" ? "Sửa trang tĩnh" : "Sửa bài viết";
  }, [articleId, articleType]);

  if (loadError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Không mở được bài viết" breadcrumb={[{ label: "Bài viết", href: listPath }]} />
        <div className="card text-center space-y-3 py-10">
          <p className="text-[16px] font-medium text-ink">{loadError}</p>
          <p className="text-[14px] text-muted">Bài có thể đã bị xoá hoặc bạn không có quyền xem.</p>
          <button type="button" onClick={() => navigate(listPath)} className="btn btn-primary">Về danh sách bài</button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Đang tải bài viết">
        <div className="h-8 w-56 rounded-lg bg-surface-subtle animate-pulse" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4">
            <div className="h-14 rounded-xl bg-surface-subtle animate-pulse" />
            <div className="h-[480px] rounded-[20px] bg-surface-subtle animate-pulse" />
          </div>
          <div className="space-y-4">
            <div className="h-56 rounded-[20px] bg-surface-subtle animate-pulse" />
            <div className="h-64 rounded-[20px] bg-surface-subtle animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={pageTitle}
        breadcrumb={[{ label: "Bài viết", href: listPath }, { label: article?.title || pageTitle }]}
        action={dirty ? <span className="text-[14px] text-muted whitespace-nowrap">Có thay đổi chưa lưu</span> : undefined}
      />

      {/* Máy tính: cột trái là bài (trên) và tóm tắt, SEO (dưới), cột phải chiếm cả hai hàng.
          Điện thoại xếp dọc: bài, khối xuất bản, rồi tóm tắt và SEO, để nút đăng không bị đẩy xuống cuối */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] items-start">
        <div className="space-y-4 min-w-0 lg:col-start-1 lg:row-start-1">
          <div>
            <label htmlFor="article-title" className="form-label mb-1.5 block">Tiêu đề {typeLabel}</label>
            <input
              id="article-title"
              ref={titleRef}
              value={form.title}
              onChange={(e) => setField("title", e.target.value)}
              onBlur={(e) => { if (e.target.value || errors.title) validateTitle(e.target.value); }}
              readOnly={readOnly}
              maxLength={255}
              placeholder={articleType === "PAGE" ? "Tiêu đề trang, ví dụ Giới thiệu phòng khám" : "Tiêu đề bài viết"}
              aria-invalid={!!errors.title}
              aria-describedby="article-title-error"
              className={`w-full rounded-xl border bg-surface px-4 py-3 text-[26px] font-semibold leading-tight text-ink placeholder:text-muted/70 outline-none transition-colors duration-150 focus:border-brand focus:ring-2 focus:ring-brand/20 sm:text-[30px] ${errors.title ? "border-danger" : readOnly ? "border-line" : "border-line hover:border-brand/50"}`}
            />
            {errors.title && <p id="article-title-error" className="mt-1 text-[12px] text-danger">{errors.title}</p>}
          </div>

          <ArticleRichEditor
            key={editorKey}
            initialContent={initialContent}
            editable={!readOnly}
            error={errors.content}
            onReady={handleEditorReady}
            onChange={markDirty}
          />
        </div>

        {/* Cột phải dính theo màn hình, dài hơn màn hình thì cuộn riêng; top 88px = header 64px + khoảng cách 24px */}
        <aside
          className="space-y-4 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-[88px] lg:max-h-[calc(100vh-112px)] lg:overflow-y-auto lg:overscroll-contain lg:-m-1 lg:p-1"
          aria-label="Thiết lập bài viết"
        >
          <ArticlePublishPanel
            article={article}
            isAdmin={isAdmin}
            readOnly={readOnly}
            dirty={dirty}
            busy={busy}
            onSave={() => void handleSave()}
            onSubmit={handleSubmit}
            onPublish={handlePublish}
            onHide={handleHide}
            onReject={() => setRejectOpen(true)}
            onDelete={() => setDeleteOpen(true)}
          />
          <ArticleMetaPanel
            articleType={articleType}
            form={form}
            errors={errors}
            readOnly={readOnly}
            categories={categories}
            staff={staff}
            setField={setField}
            onBlurAlt={validateAlt}
          />
        </aside>

        {/* Giống WordPress và Yoast: tóm tắt và SEO nằm ngay dưới nội dung */}
        <div className="space-y-4 min-w-0 lg:col-start-1 lg:row-start-2">
          <ArticleExcerptPanel form={form} readOnly={readOnly} setField={setField} />
          <ArticleSeoPanel
            articleType={articleType}
            form={form}
            readOnly={readOnly}
            isAdmin={isAdmin}
            publishedSlug={status === "PUBLISHED" ? article?.slug : undefined}
            setField={setField}
          />
        </div>
      </div>

      {/* Portal ra body: khung trang có transform (animate-pageIn) làm position fixed bị gò vào vùng nội dung */}
      {createPortal(
        <>
          {rejectOpen && article && (
            <RejectArticleModal
              title={article.title}
              submitting={busy === "reject"}
              onConfirm={handleReject}
              onCancel={() => setRejectOpen(false)}
            />
          )}
          <ConfirmModal
            open={deleteOpen && !!article}
            title={`Xoá ${typeLabel} "${article?.title ?? ""}"?`}
            message="Bài biến mất khỏi trang công khai và danh sách. Link đã chia sẻ sẽ báo không tìm thấy."
            confirmLabel={articleType === "PAGE" ? "Xoá trang" : "Xoá bài"}
            confirmVariant="danger"
            submitting={busy === "delete"}
            onConfirm={handleDelete}
            onCancel={() => setDeleteOpen(false)}
          />
        </>,
        document.body,
      )}
    </div>
  );
}
