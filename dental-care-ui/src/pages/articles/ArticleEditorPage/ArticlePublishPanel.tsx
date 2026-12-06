// Cột phải trang soạn bài: trạng thái và các nút lưu, gửi duyệt, đăng, ẩn, trả bài, xoá
import { useState } from "react";
import StatusBadge from "../../../components/ui/StatusBadge";
import { ARTICLE_STATUS_BADGE, type Article } from "../../../types/article";
import { formatDateTime, isScheduled } from "../articleUtils";

export type EditorAction = "save" | "submit" | "publish" | "hide" | "reject" | "delete";

interface ArticlePublishPanelProps {
  article: Article | null;
  isAdmin: boolean;
  readOnly: boolean;
  dirty: boolean;
  busy: EditorAction | null;
  onSave: () => void;
  onSubmit: () => void;
  onPublish: (publishAt?: string) => void;
  onHide: () => void;
  onReject: () => void;
  onDelete: () => void;
}

export default function ArticlePublishPanel({
  article, isAdmin, readOnly, dirty, busy, onSave, onSubmit, onPublish, onHide, onReject, onDelete,
}: ArticlePublishPanelProps) {
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [publishAt, setPublishAt] = useState("");
  const status = article?.status ?? "DRAFT";
  const badge = ARTICLE_STATUS_BADGE[status];
  const scheduled = article ? isScheduled(article) : false;
  const disabled = busy !== null;

  return (
    <section className="card space-y-4" aria-labelledby="publish-title">
      <div className="flex items-center justify-between gap-2">
        <h2 id="publish-title" className="text-[16px] font-semibold text-ink">Xuất bản</h2>
        <StatusBadge label={scheduled ? "Hẹn giờ đăng" : badge.label} variant={scheduled ? "info" : badge.variant} />
      </div>

      {article?.reviewNote && status === "DRAFT" && (
        <div role="status" className="rounded-xl border border-warning bg-warning-soft px-3 py-2 text-[14px] text-ink">
          <p className="font-medium">Bài bị trả về</p>
          <p className="mt-0.5 whitespace-pre-line">{article.reviewNote}</p>
        </div>
      )}

      <dl className="space-y-1 text-[14px]">
        {article?.publishedAt && status === "PUBLISHED" && (
          <div className="flex justify-between gap-2">
            <dt className="text-muted">{scheduled ? "Sẽ đăng lúc" : "Đăng lúc"}</dt>
            <dd className="text-ink">{formatDateTime(article.publishedAt)}</dd>
          </div>
        )}
        {article?.updatedAt && (
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Lưu gần nhất</dt>
            <dd className="text-ink">{formatDateTime(article.updatedAt)}</dd>
          </div>
        )}
        {article && (
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Lượt xem</dt>
            <dd className="text-ink">{article.viewCount ?? 0}</dd>
          </div>
        )}
      </dl>

      {readOnly ? (
        <p className="text-[14px] text-muted">
          {status === "PENDING_REVIEW"
            ? "Bài đang chờ Admin duyệt nên tạm khoá sửa."
            : "Bài đã qua bước duyệt, liên hệ Admin nếu cần sửa."}
        </p>
      ) : (
        <div className="space-y-2">
          <button type="button" onClick={onSave} disabled={disabled} aria-busy={busy === "save"}
            className="btn btn-secondary w-full">
            {busy === "save" ? "Đang lưu..." : !article ? "Lưu nháp" : dirty ? "Lưu thay đổi" : "Lưu lại"}
          </button>

          {!isAdmin && status === "DRAFT" && (
            <button type="button" onClick={onSubmit} disabled={disabled} aria-busy={busy === "submit"} className="btn btn-primary w-full">
              {busy === "submit" ? "Đang gửi..." : "Gửi duyệt"}
            </button>
          )}

          {isAdmin && (
            <>
              <button type="button" onClick={() => onPublish()} disabled={disabled} aria-busy={busy === "publish"} className="btn btn-primary w-full">
                {busy === "publish" ? "Đang đăng..." : status === "PUBLISHED" && !scheduled ? "Cập nhật bài đã đăng" : "Đăng ngay"}
              </button>
              {!(status === "PUBLISHED" && !scheduled) && (
                scheduleOpen ? (
                  <div className="space-y-2 rounded-xl border border-line p-3">
                    <label htmlFor="article-publish-at" className="form-label block">Giờ đăng</label>
                    <input id="article-publish-at" type="datetime-local" value={publishAt}
                      onChange={(e) => setPublishAt(e.target.value)} className="form-input" />
                    <div className="flex gap-2">
                      <button type="button" disabled={disabled || !publishAt}
                        onClick={() => onPublish(`${publishAt}:00`)} className="btn btn-primary flex-1">
                        Hẹn giờ đăng
                      </button>
                      <button type="button" onClick={() => setScheduleOpen(false)} className="btn btn-secondary">Huỷ</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => setScheduleOpen(true)} disabled={disabled} className="btn btn-secondary w-full">
                    {scheduled ? "Đổi giờ đăng" : "Chọn giờ đăng"}
                  </button>
                )
              )}
              {status === "PENDING_REVIEW" && (
                <button type="button" onClick={onReject} disabled={disabled} className="btn btn-secondary w-full">Trả bài</button>
              )}
              {status === "PUBLISHED" && (
                <button type="button" onClick={onHide} disabled={disabled} aria-busy={busy === "hide"} className="btn btn-secondary w-full">
                  {busy === "hide" ? "Đang ẩn..." : "Ẩn bài"}
                </button>
              )}
              {article && (
                <button type="button" onClick={onDelete} disabled={disabled} className="btn btn-danger-soft w-full">Xoá bài</button>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
