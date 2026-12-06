// Cột phải trang soạn bài: phân loại, tác giả, ảnh bìa (tóm tắt nằm dưới nội dung, xem ArticleExcerptPanel)
import { useRef, useState } from "react";
import { toast } from "sonner";
import { uploadArticleImage } from "../../../api/articleApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import type { ArticleCategory, ArticleType, StaffBrief } from "../../../types/article";
import EditorPanel from "./EditorPanel";
import { validateImageFile, type ArticleForm, type FormErrors, type SetField } from "./articleEditorTypes";

interface ArticleMetaPanelProps {
  articleType: ArticleType;
  form: ArticleForm;
  errors: FormErrors;
  readOnly: boolean;
  categories: ArticleCategory[];
  staff: StaffBrief[];
  setField: SetField;
  onBlurAlt: () => void;
}

export default function ArticleMetaPanel({
  articleType, form, errors, readOnly, categories, staff, setField, onBlurAlt,
}: ArticleMetaPanelProps) {
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const doctors = staff.filter((s) => s.staffType === 1);

  const handleCover = async (file: File | undefined) => {
    if (!file) return;
    const problem = validateImageFile(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    setUploading(true);
    try {
      const res = await uploadArticleImage(file);
      setField("coverImageUrl", res.data.data.url);
    } catch (err) {
      toast.error(getErrorMessage(err, "Không tải được ảnh bìa, thử lại sau"));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <>
      <EditorPanel title="Phân loại" hasError={!!errors.categoryId}>
        {articleType === "POST" && (
          <div>
            <label htmlFor="article-category" className="form-label mb-1.5 block">
              Danh mục <span className="text-danger">*</span>
            </label>
            <select
              id="article-category"
              value={form.categoryId}
              onChange={(e) => setField("categoryId", e.target.value)}
              disabled={readOnly}
              aria-invalid={!!errors.categoryId}
              aria-describedby="article-category-error"
              className="form-input"
            >
              <option value="">Chọn danh mục</option>
              {categories.map((root) => (
                <optgroup key={root.categoryId} label={root.name}>
                  <option value={root.categoryId}>
                    {root.name}{root.active === false ? " (đang tắt)" : ""}
                  </option>
                  {root.children.map((c) => (
                    <option key={c.categoryId} value={c.categoryId}>
                      {"\u00a0\u00a0"}{c.name}{c.active === false ? " (đang tắt)" : ""}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {errors.categoryId && (
              <p id="article-category-error" className="mt-1 text-[12px] text-danger">{errors.categoryId}</p>
            )}
          </div>
        )}
        <div>
          <label htmlFor="article-author" className="form-label mb-1.5 block">Tác giả hiển thị</label>
          <select
            id="article-author"
            value={form.authorStaffId}
            onChange={(e) => setField("authorStaffId", e.target.value)}
            disabled={readOnly}
            className="form-input"
          >
            <option value="">Không ghi tác giả</option>
            {staff.map((s) => <option key={s.staffId} value={s.staffId}>{s.fullName}</option>)}
          </select>
        </div>
        {articleType === "POST" && (
          <div>
            <label htmlFor="article-reviewer" className="form-label mb-1.5 block">Bác sĩ thẩm định</label>
            <select
              id="article-reviewer"
              value={form.medicalReviewerStaffId}
              onChange={(e) => setField("medicalReviewerStaffId", e.target.value)}
              disabled={readOnly}
              className="form-input"
            >
              <option value="">Chưa có</option>
              {doctors.map((s) => <option key={s.staffId} value={s.staffId}>{s.fullName}</option>)}
            </select>
            <p className="mt-1 text-[12px] text-muted">Bài y khoa có bác sĩ thẩm định được Google đánh giá tin cậy hơn.</p>
          </div>
        )}
      </EditorPanel>

      <EditorPanel title="Ảnh bìa" hasError={!!errors.coverImageAlt}>
        {form.coverImageUrl ? (
          <img src={form.coverImageUrl} alt="" className="aspect-[16/9] w-full rounded-xl border border-line object-cover" />
        ) : (
          <div className="flex aspect-[16/9] w-full items-center justify-center rounded-xl border border-dashed border-line text-[14px] text-muted">
            Chưa có ảnh bìa
          </div>
        )}
        {!readOnly && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="btn btn-secondary">
              {uploading ? "Đang tải ảnh..." : form.coverImageUrl ? "Đổi ảnh bìa" : "Tải ảnh bìa"}
            </button>
            {form.coverImageUrl && (
              <button type="button" onClick={() => { setField("coverImageUrl", ""); setField("coverImageAlt", ""); }} className="btn btn-secondary">
                Gỡ ảnh bìa
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
              onChange={(e) => void handleCover(e.target.files?.[0])} />
          </div>
        )}
        {form.coverImageUrl && (
          <div>
            <label htmlFor="article-cover-alt" className="form-label mb-1.5 block">
              Mô tả ảnh bìa <span className="text-danger">*</span>
            </label>
            <input
              id="article-cover-alt"
              value={form.coverImageAlt}
              onChange={(e) => setField("coverImageAlt", e.target.value)}
              onBlur={onBlurAlt}
              readOnly={readOnly}
              aria-invalid={!!errors.coverImageAlt}
              aria-describedby="article-cover-alt-error"
              placeholder="Ví dụ: Bệnh nhân đeo khay niềng trong suốt"
              className="form-input"
            />
            {errors.coverImageAlt && (
              <p id="article-cover-alt-error" className="mt-1 text-[12px] text-danger">{errors.coverImageAlt}</p>
            )}
          </div>
        )}
      </EditorPanel>
    </>
  );
}
