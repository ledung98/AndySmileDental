// Modal tạo hoặc sửa danh mục bài viết (chỉ Admin). Tối đa 2 cấp: chỉ chọn được danh mục gốc làm cha
import { useRef, useState } from "react";
import { toast } from "sonner";
import { createArticleCategory, updateArticleCategory } from "../../../api/articleApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import DialogA11y from "../../../components/shared/DialogA11y";
import type { ArticleCategory, SaveArticleCategoryRequest } from "../../../types/article";
import type { DentalServiceResponse } from "../../../types/dentalService";

interface ArticleCategoryModalProps {
  editing: ArticleCategory | null;
  // Danh mục cha gợi sẵn khi bấm "Thêm danh mục con"
  defaultParentId?: string;
  roots: ArticleCategory[];
  services: DentalServiceResponse[];
  onClose: () => void;
  onSaved: () => void;
}

export default function ArticleCategoryModal({
  editing,
  defaultParentId,
  roots,
  services,
  onClose,
  onSaved,
}: ArticleCategoryModalProps) {
  const [name, setName] = useState(editing?.name ?? "");
  const [slug, setSlug] = useState(editing?.slug ?? "");
  const [parentId, setParentId] = useState(editing?.parentId ?? defaultParentId ?? "");
  const [serviceId, setServiceId] = useState(editing?.serviceId ? String(editing.serviceId) : "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [showInMenu, setShowInMenu] = useState(editing?.showInMenu ?? false);
  const [active, setActive] = useState(editing?.active ?? true);
  const [sortOrder, setSortOrder] = useState(String(editing?.sortOrder ?? 0));
  const [metaTitle, setMetaTitle] = useState(editing?.metaTitle ?? "");
  const [metaDescription, setMetaDescription] = useState(editing?.metaDescription ?? "");
  const [nameError, setNameError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  // Danh mục đang có con thì không chuyển thành danh mục con được (giữ tối đa 2 cấp)
  const hasChildren = (editing?.children?.length ?? 0) > 0;
  const parentOptions = roots.filter((r) => r.categoryId !== editing?.categoryId);

  const validateName = (value: string) => {
    const message = value.trim() ? "" : "Nhập tên danh mục, ví dụ Niềng răng";
    setNameError(message);
    return !message;
  };

  const handleSubmit = async () => {
    if (!validateName(name)) {
      nameRef.current?.focus();
      return;
    }
    const payload: SaveArticleCategoryRequest = {
      name: name.trim(),
      slug: slug.trim() || undefined,
      parentId: parentId || undefined,
      serviceId: serviceId ? Number(serviceId) : undefined,
      description: description.trim() || undefined,
      showInMenu,
      active,
      sortOrder: Number(sortOrder) || 0,
      metaTitle: metaTitle.trim() || undefined,
      metaDescription: metaDescription.trim() || undefined,
    };
    setSubmitting(true);
    try {
      if (editing) {
        await updateArticleCategory(editing.categoryId, payload);
        toast.success("Đã cập nhật danh mục");
      } else {
        await createArticleCategory(payload);
        toast.success("Đã tạo danh mục");
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err, "Không lưu được danh mục"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fadeIn">
      <DialogA11y onClose={onClose} disableEscape={submitting} />
      <div className="bg-surface-raised rounded-[20px] border border-line w-full max-w-lg shadow-xl max-h-[90vh] flex flex-col">
        <h2 className="text-[20px] font-semibold text-ink px-6 pt-6 pb-4">
          {editing ? `Sửa danh mục "${editing.name}"` : "Thêm danh mục"}
        </h2>

        <div className="space-y-4 overflow-y-auto px-6 pb-2">
          <div>
            <label htmlFor="cat-name" className="form-label mb-1.5 block">
              Tên danh mục <span className="text-danger">*</span>
            </label>
            <input
              id="cat-name"
              ref={nameRef}
              value={name}
              onChange={(e) => { setName(e.target.value); if (nameError) setNameError(""); }}
              onBlur={(e) => { if (e.target.value) validateName(e.target.value); }}
              aria-invalid={!!nameError}
              aria-describedby="cat-name-error"
              className="form-input"
            />
            {nameError && <p id="cat-name-error" className="mt-1 text-[12px] text-danger">{nameError}</p>}
          </div>

          <div>
            <label htmlFor="cat-slug" className="form-label mb-1.5 block">Đường dẫn</label>
            <div className="flex items-center gap-2">
              <span className="text-[14px] text-muted whitespace-nowrap">/chuyen-muc/</span>
              <input
                id="cat-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="tu-sinh-tu-ten"
                className="form-input"
              />
            </div>
            <p className="mt-1 text-[12px] text-muted">Bỏ trống để tự sinh từ tên, không dấu, nối bằng gạch ngang.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cat-parent" className="form-label mb-1.5 block">Danh mục cha</label>
              <select
                id="cat-parent"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                disabled={hasChildren}
                className="form-input"
              >
                <option value="">Không có (danh mục gốc)</option>
                {parentOptions.map((r) => (
                  <option key={r.categoryId} value={r.categoryId}>{r.name}</option>
                ))}
              </select>
              {hasChildren && (
                <p className="mt-1 text-[12px] text-muted">Đang có danh mục con nên phải là danh mục gốc.</p>
              )}
            </div>
            <div>
              <label htmlFor="cat-service" className="form-label mb-1.5 block">Dịch vụ gắn kèm</label>
              <select
                id="cat-service"
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="form-input"
              >
                <option value="">Không gắn</option>
                {services.map((s) => (
                  <option key={s.serviceId} value={s.serviceId}>{s.serviceName}</option>
                ))}
              </select>
            </div>
          </div>
          <p className="-mt-2 text-[12px] text-muted">
            Gắn dịch vụ để nút đặt lịch cuối bài chọn sẵn dịch vụ đó.
          </p>

          <div>
            <label htmlFor="cat-desc" className="form-label mb-1.5 block">Mô tả</label>
            <textarea
              id="cat-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Hiện ở đầu trang danh mục"
              className="form-input resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <label className="flex items-center gap-2 min-h-11 text-[14px] text-ink cursor-pointer">
              <input type="checkbox" checked={showInMenu} onChange={(e) => setShowInMenu(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" />
              Hiện trên menu
            </label>
            <label className="flex items-center gap-2 min-h-11 text-[14px] text-ink cursor-pointer">
              <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" />
              Đang bật
            </label>
            <div>
              <label htmlFor="cat-order" className="form-label mb-1.5 block">Thứ tự</label>
              <input
                id="cat-order"
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="form-input"
              />
            </div>
          </div>

          <details className="rounded-xl border border-line px-4 py-3">
            <summary className="cursor-pointer text-[14px] font-medium text-ink">Tuỳ chỉnh SEO</summary>
            <div className="space-y-3 pt-3">
              <div>
                <label htmlFor="cat-meta-title" className="form-label mb-1.5 block">Tiêu đề trên Google</label>
                <input id="cat-meta-title" value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} className="form-input" />
                <p className="mt-1 text-[12px] text-muted">{metaTitle.length}/60 ký tự khuyến nghị</p>
              </div>
              <div>
                <label htmlFor="cat-meta-desc" className="form-label mb-1.5 block">Mô tả trên Google</label>
                <textarea id="cat-meta-desc" value={metaDescription} onChange={(e) => setMetaDescription(e.target.value)} rows={2} className="form-input resize-none" />
                <p className="mt-1 text-[12px] text-muted">{metaDescription.length}/155 ký tự khuyến nghị</p>
              </div>
            </div>
          </details>
        </div>

        <div className="flex gap-3 justify-end px-6 py-5 border-t border-line mt-4">
          <button type="button" onClick={onClose} disabled={submitting} className="btn btn-secondary">
            Huỷ
          </button>
          <button type="button" onClick={handleSubmit} disabled={submitting} className="btn btn-primary">
            {submitting ? "Đang lưu..." : editing ? "Lưu danh mục" : "Tạo danh mục"}
          </button>
        </div>
      </div>
    </div>
  );
}
