// Trang quản lý danh mục bài viết (Admin): cây 2 cấp, gắn dịch vụ, bật hiện trên menu header
import { useCallback, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { FolderTree } from "lucide-react";
import { deleteArticleCategory, getAdminArticleCategories } from "../../api/articleApi";
import { getDentalServices } from "../../api/dentalServiceApi";
import { getErrorMessage } from "../../utils/errorUtils";
import useAutoLoad from "../../hooks/useAutoLoad";
import PageHeader from "../../components/ui/PageHeader";
import RowActions, { type RowAction } from "../../components/ui/RowActions";
import TableSkeletonBody from "../../components/ui/TableSkeletonBody";
import ConfirmModal from "../../components/shared/ConfirmModal";
import ArticleCategoryModal from "./ArticleCategoryPage/ArticleCategoryModal";
import type { ArticleCategory } from "../../types/article";
import type { DentalServiceResponse } from "../../types/dentalService";

interface ModalState {
  editing: ArticleCategory | null;
  defaultParentId?: string;
}

export default function ArticleCategoryPage() {
  const [tree, setTree] = useState<ArticleCategory[]>([]);
  const [services, setServices] = useState<DentalServiceResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ArticleCategory | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Tải cây danh mục và danh sách dịch vụ đang hoạt động để chọn gắn kèm
  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Dịch vụ chỉ để chọn gắn kèm, lỗi thì vẫn hiện cây danh mục (API dịch vụ cho tối đa 100 mỗi trang)
      const [cats, svc] = await Promise.all([
        getAdminArticleCategories(),
        getDentalServices({ page: 0, size: 100, isActive: true }).catch(() => null),
      ]);
      setTree(cats.data.data);
      if (svc) setServices(svc.data.data.content);
      else toast.error("Không tải được danh sách dịch vụ để gắn kèm");
    } catch (err) {
      toast.error(getErrorMessage(err, "Không tải được danh mục bài viết"));
    } finally {
      setLoading(false);
    }
  }, []);

  useAutoLoad(load);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteArticleCategory(deleteTarget.categoryId);
      toast.success(`Đã xoá danh mục "${deleteTarget.name}"`);
      setDeleteTarget(null);
      void load();
    } catch (err) {
      toast.error(getErrorMessage(err, "Không xoá được danh mục"));
    } finally {
      setDeleting(false);
    }
  };

  // Hàng của bảng: danh mục gốc rồi tới các danh mục con thụt vào
  const rows = tree.flatMap((root) => [
    { cat: root, level: 0 },
    ...root.children.map((child) => ({ cat: child, level: 1 })),
  ]);

  const actionsFor = (cat: ArticleCategory, level: number): RowAction[] => [
    { label: "Sửa", onClick: () => setModal({ editing: cat }) },
    ...(level === 0
      ? [{ label: "Thêm danh mục con", onClick: () => setModal({ editing: null, defaultParentId: cat.categoryId }) }]
      : []),
    { label: "Xoá", variant: "danger" as const, onClick: () => setDeleteTarget(cat) },
  ];

  return (
    <div className="space-y-5 animate-fadeIn">
      <PageHeader
        breadcrumb={[{ label: "Quản trị" }, { label: "Bài viết" }, { label: "Danh mục" }]}
        title="Danh mục bài viết"
        subtitle="Tối đa 2 cấp. Danh mục bật Hiện trên menu sẽ xuất hiện ở thanh menu trang công khai."
        action={
          <button type="button" onClick={() => setModal({ editing: null })} className="btn btn-primary">
            Thêm danh mục
          </button>
        }
      />

      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[860px]">
            <thead>
              <tr>
                <th className="min-w-52">Tên danh mục</th>
                <th>Dịch vụ gắn kèm</th>
                <th className="text-center">Trên menu</th>
                <th className="text-center">Trạng thái</th>
                <th className="w-20 text-center">Thứ tự</th>
                <th className="text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading && tree.length === 0 ? (
                <TableSkeletonBody rows={6} cols={6} />
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-4">
                    <div className="rounded-2xl border border-dashed border-line bg-surface-subtle py-10 text-center mx-4">
                      <FolderTree size={20} strokeWidth={1.75} className="mx-auto mb-3 text-muted" />
                      <p className="text-[14px] font-medium text-ink">Chưa có danh mục bài viết</p>
                      <p className="text-[14px] text-muted mt-1">Tạo danh mục để xếp bài theo chuyên môn như Niềng răng, Implant.</p>
                      <button type="button" onClick={() => setModal({ editing: null })} className="btn btn-primary mt-4">
                        Thêm danh mục
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map(({ cat, level }) => (
                  <tr key={cat.categoryId}>
                    <td>
                      <div className={level === 1 ? "pl-6 border-l-2 border-line" : ""}>
                        <div className="font-medium text-ink">{cat.name}</div>
                        <div className="text-[12px] text-muted">/chuyen-muc/{cat.slug}</div>
                      </div>
                    </td>
                    <td className="text-muted">{cat.serviceName ?? "Không gắn"}</td>
                    <td className="text-center">
                      {cat.showInMenu
                        ? <span className="badge badge-info">Có</span>
                        : <span className="text-muted">Không</span>}
                    </td>
                    <td className="text-center">
                      <span className={`badge ${cat.active ? "badge-success" : "badge-muted"}`}>
                        {cat.active ? "Đang bật" : "Đang tắt"}
                      </span>
                    </td>
                    <td className="text-center text-muted">{cat.sortOrder ?? 0}</td>
                    <td><RowActions actions={actionsFor(cat, level)} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Portal ra body: khung trang có transform (animate-pageIn) làm position fixed bị gò vào vùng nội dung */}
      {createPortal(
        <>
          {modal && (
            <ArticleCategoryModal
              key={modal.editing?.categoryId ?? `new-${modal.defaultParentId ?? "root"}`}
              editing={modal.editing}
              defaultParentId={modal.defaultParentId}
              roots={tree}
              services={services}
              onClose={() => setModal(null)}
              onSaved={() => void load()}
            />
          )}

          <ConfirmModal
            open={!!deleteTarget}
            title={deleteTarget ? `Xoá danh mục "${deleteTarget.name}"?` : ""}
            message="Chỉ xoá được danh mục không còn bài viết và không còn danh mục con."
            confirmLabel="Xoá danh mục"
            confirmVariant="danger"
            submitting={deleting}
            onConfirm={handleDelete}
            onCancel={() => setDeleteTarget(null)}
          />
        </>,
        document.body,
      )}
    </div>
  );
}
