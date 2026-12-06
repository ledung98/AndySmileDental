// Cột chính trang soạn bài, dưới nội dung: tóm tắt hiện ở thẻ bài trong danh sách
import type { ArticleForm, SetField } from "./articleEditorTypes";

interface ArticleExcerptPanelProps {
  form: ArticleForm;
  readOnly: boolean;
  setField: SetField;
}

export default function ArticleExcerptPanel({ form, readOnly, setField }: ArticleExcerptPanelProps) {
  return (
    <section className="card space-y-2" aria-labelledby="excerpt-title">
      <h2 id="excerpt-title" className="text-[16px] font-semibold text-ink">
        <label htmlFor="article-excerpt">Tóm tắt</label>
      </h2>
      <textarea
        id="article-excerpt"
        value={form.excerpt}
        onChange={(e) => setField("excerpt", e.target.value)}
        readOnly={readOnly}
        rows={3}
        maxLength={500}
        placeholder="Hai, ba câu hiện ở thẻ bài trong danh sách"
        className="form-input resize-none"
      />
      <p className="text-[12px] text-muted">Bỏ trống thì lấy đoạn đầu của nội dung.</p>
    </section>
  );
}
