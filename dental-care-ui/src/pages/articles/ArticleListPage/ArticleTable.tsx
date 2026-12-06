// Bảng danh sách bài viết: tiêu đề kèm đường dẫn, danh mục, người soạn (chỉ Admin), trạng thái, lần sửa cuối
import { Link } from "react-router-dom";
import { FileText } from "lucide-react";
import TableSkeletonBody from "../../../components/ui/TableSkeletonBody";
import StatusBadge from "../../../components/ui/StatusBadge";
import { ARTICLE_STATUS_BADGE, type Article } from "../../../types/article";
import { formatDateTime, isScheduled } from "../articleUtils";

interface ArticleTableProps {
  articles: Article[];
  loading: boolean;
  base: string;
  isAdmin: boolean;
  filtered: boolean;
  onClearFilters: () => void;
}

export default function ArticleTable({ articles, loading, base, isAdmin, filtered, onClearFilters }: ArticleTableProps) {
  const cols = isAdmin ? 6 : 5;
  const isInitialLoad = loading && articles.length === 0;

  return (
    <div className="overflow-x-auto">
      <div className={`transition-opacity duration-200 ${!isInitialLoad && loading ? "opacity-40 pointer-events-none" : ""}`}>
        <table className="data-table min-w-[900px]">
          <thead>
            <tr>
              <th>Tiêu đề</th>
              <th>Danh mục</th>
              {isAdmin && <th>Người soạn</th>}
              <th>Trạng thái</th>
              <th>Sửa lần cuối</th>
              <th className="text-right">Lượt xem</th>
            </tr>
          </thead>
          <tbody>
            {isInitialLoad ? (
              <TableSkeletonBody rows={8} cols={cols} />
            ) : articles.length === 0 ? (
              <tr>
                <td colSpan={cols} className="py-4">
                  <div className="rounded-2xl border border-dashed border-line bg-surface-subtle py-10 text-center mx-4">
                    <FileText size={20} strokeWidth={1.75} className="mx-auto mb-3 text-muted" />
                    {filtered ? (
                      <>
                        <p className="text-[14px] font-medium text-ink">Không có bài nào khớp bộ lọc</p>
                        <button type="button" onClick={onClearFilters} className="btn btn-secondary mt-4">Xoá bộ lọc</button>
                      </>
                    ) : (
                      <>
                        <p className="text-[14px] font-medium text-ink">Chưa có bài viết nào</p>
                        <p className="text-[14px] text-muted mt-1">Bài kiến thức nha khoa giúp khách tìm thấy phòng khám trên Google.</p>
                        <Link to={`${base}/articles/new`} className="btn btn-primary mt-4">Viết bài mới</Link>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              articles.map((a) => {
                const badge = a.status ? ARTICLE_STATUS_BADGE[a.status] : null;
                return (
                  <tr key={a.articleId}>
                    <td className="max-w-[360px]">
                      <Link to={`${base}/articles/${a.articleId}`} className="font-medium text-ink hover:text-brand line-clamp-2">
                        {a.title}
                      </Link>
                      <div className="text-[12px] text-muted truncate">
                        {a.articleType === "PAGE" ? `Trang tĩnh · /trang/${a.slug}` : `/bai-viet/${a.slug}`}
                      </div>
                    </td>
                    <td className="text-muted">{a.category?.name ?? (a.articleType === "PAGE" ? "Trang tĩnh" : "Chưa chọn")}</td>
                    {isAdmin && <td className="text-muted">{a.createdByName ?? ""}</td>}
                    <td>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {badge && <StatusBadge label={badge.label} variant={badge.variant} />}
                        {isScheduled(a) && <span className="badge badge-info">Hẹn {formatDateTime(a.publishedAt)}</span>}
                        {a.status === "DRAFT" && a.reviewNote && <span className="badge badge-danger">Bị trả về</span>}
                      </div>
                    </td>
                    <td className="text-muted whitespace-nowrap">{formatDateTime(a.updatedAt)}</td>
                    <td className="text-right text-muted">{a.viewCount ?? 0}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
