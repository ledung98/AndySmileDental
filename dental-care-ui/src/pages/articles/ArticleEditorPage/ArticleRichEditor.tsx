// Trình soạn thảo TipTap cho nội dung bài: H2, H3, đậm, nghiêng, danh sách, trích dẫn, link, ảnh.
// Không có H1 vì H1 là tiêu đề bài. Nội dung lưu dạng JSON (jsonb ở Backend)
import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { Placeholder } from "@tiptap/extensions";
import {
  Bold, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Quote, Redo2, Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { uploadArticleImage } from "../../../api/articleApi";
import { getErrorMessage } from "../../../utils/errorUtils";
import { isSafeLink, validateImageFile } from "./articleEditorTypes";

interface ArticleRichEditorProps {
  initialContent: object | null;
  editable: boolean;
  error?: string;
  onReady: (editor: Editor) => void;
  onChange: () => void;
}

interface PendingImage {
  url: string;
  alt: string;
}

export default function ArticleRichEditor({ initialContent, editable, error, onReady, onChange }: ArticleRichEditorProps) {
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        horizontalRule: false,
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: "https",
          HTMLAttributes: { rel: "noopener noreferrer", target: null },
        },
      }),
      Image.configure({ HTMLAttributes: { loading: "lazy" } }),
      Placeholder.configure({ placeholder: "Viết nội dung bài. Dùng Tiêu đề mục để chia bài thành các phần." }),
    ],
    content: initialContent ?? undefined,
    editable,
    editorProps: {
      attributes: { class: "article-content px-5 py-4", "aria-label": "Nội dung bài viết" },
    },
    onUpdate: () => onChangeRef.current(),
  });

  useEffect(() => {
    if (editor) onReady(editor);
  }, [editor, onReady]);

  useEffect(() => {
    if (editor && editor.isEditable !== editable) editor.setEditable(editable);
  }, [editor, editable]);

  // Trạng thái nút trên thanh công cụ, cập nhật theo vị trí con trỏ
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h2: e?.isActive("heading", { level: 2 }) ?? false,
      h3: e?.isActive("heading", { level: 3 }) ?? false,
      bold: e?.isActive("bold") ?? false,
      italic: e?.isActive("italic") ?? false,
      bullet: e?.isActive("bulletList") ?? false,
      ordered: e?.isActive("orderedList") ?? false,
      quote: e?.isActive("blockquote") ?? false,
      link: e?.isActive("link") ?? false,
      canUndo: e?.can().undo() ?? false,
      canRedo: e?.can().redo() ?? false,
    }),
  });

  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState("");
  const [linkError, setLinkError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [pendingImage, setPendingImage] = useState<PendingImage | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!editor) return null;

  const openLink = () => {
    setLinkValue((editor.getAttributes("link").href as string | undefined) ?? "");
    setLinkError("");
    setLinkOpen(true);
  };

  const applyLink = () => {
    const href = linkValue.trim();
    if (!isSafeLink(href)) {
      setLinkError("Nhập link bắt đầu bằng https:// hoặc đường dẫn nội bộ như /bai-viet/...");
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    setLinkOpen(false);
  };

  const removeLink = () => {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    setLinkOpen(false);
  };

  // Upload ảnh lên Cloudinary rồi hỏi mô tả ảnh trước khi chèn
  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const problem = validateImageFile(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    setUploading(true);
    try {
      const res = await uploadArticleImage(file);
      setPendingImage({ url: res.data.data.url, alt: "" });
    } catch (err) {
      toast.error(getErrorMessage(err, "Không tải được ảnh lên, thử lại sau"));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const insertImage = () => {
    if (!pendingImage) return;
    editor.chain().focus().setImage({ src: pendingImage.url, alt: pendingImage.alt.trim() }).run();
    setPendingImage(null);
  };

  const tools = [
    { label: "Tiêu đề mục (H2)", icon: Heading2, active: state?.h2, run: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { label: "Tiêu đề phụ (H3)", icon: Heading3, active: state?.h3, run: () => editor.chain().focus().toggleHeading({ level: 3 }).run() },
    { label: "In đậm", icon: Bold, active: state?.bold, run: () => editor.chain().focus().toggleBold().run() },
    { label: "In nghiêng", icon: Italic, active: state?.italic, run: () => editor.chain().focus().toggleItalic().run() },
    { label: "Danh sách chấm", icon: List, active: state?.bullet, run: () => editor.chain().focus().toggleBulletList().run() },
    { label: "Danh sách số", icon: ListOrdered, active: state?.ordered, run: () => editor.chain().focus().toggleOrderedList().run() },
    { label: "Trích dẫn", icon: Quote, active: state?.quote, run: () => editor.chain().focus().toggleBlockquote().run() },
    { label: "Gắn link", icon: Link2, active: state?.link, run: openLink },
  ];

  return (
    <div className={`card p-0! overflow-clip ${error ? "border-danger!" : ""}`}>
      {editable && (
        <div className="sticky top-16 z-10 border-b border-line bg-surface-raised">
          <div role="toolbar" aria-label="Định dạng nội dung" className="flex flex-wrap items-center gap-1 px-2 py-2">
            {tools.map(({ label, icon: Icon, active, run }) => (
              <button
                key={label}
                type="button"
                onClick={run}
                aria-label={label}
                aria-pressed={!!active}
                title={label}
                className={`btn-icon ${active ? "active" : ""}`}
              >
                <Icon size={20} strokeWidth={1.75} />
              </button>
            ))}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              aria-label="Chèn ảnh"
              title="Chèn ảnh"
              className="btn-icon disabled:opacity-50"
            >
              <ImagePlus size={20} strokeWidth={1.75} />
            </button>
            <span className="mx-1 h-6 w-px bg-line" aria-hidden />
            <button type="button" onClick={() => editor.chain().focus().undo().run()} disabled={!state?.canUndo}
              aria-label="Hoàn tác" title="Hoàn tác" className="btn-icon disabled:opacity-40">
              <Undo2 size={20} strokeWidth={1.75} />
            </button>
            <button type="button" onClick={() => editor.chain().focus().redo().run()} disabled={!state?.canRedo}
              aria-label="Làm lại" title="Làm lại" className="btn-icon disabled:opacity-40">
              <Redo2 size={20} strokeWidth={1.75} />
            </button>
            {uploading && <span className="ml-2 text-[14px] text-muted">Đang tải ảnh...</span>}
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => void handleFile(e.target.files?.[0])}
            />
          </div>

          {linkOpen && (
            <div className="border-t border-line px-3 py-3">
              <label htmlFor="editor-link" className="form-label mb-1.5 block">Địa chỉ link</label>
              <div className="flex flex-wrap gap-2">
                <input
                  id="editor-link"
                  autoFocus
                  value={linkValue}
                  onChange={(e) => { setLinkValue(e.target.value); if (linkError) setLinkError(""); }}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyLink(); } }}
                  placeholder="https://... hoặc /bai-viet/..."
                  aria-invalid={!!linkError}
                  className="form-input flex-1 min-w-60"
                />
                <button type="button" onClick={applyLink} className="btn btn-primary">Gắn link</button>
                {state?.link && <button type="button" onClick={removeLink} className="btn btn-secondary">Gỡ link</button>}
                <button type="button" onClick={() => setLinkOpen(false)} className="btn btn-secondary">Huỷ</button>
              </div>
              {linkError && <p className="mt-1 text-[12px] text-danger">{linkError}</p>}
            </div>
          )}

          {pendingImage && (
            <div className="border-t border-line px-3 py-3 flex flex-wrap items-end gap-3">
              <img src={pendingImage.url} alt="" className="h-16 w-24 rounded-xl border border-line object-cover" />
              <div className="flex-1 min-w-60">
                <label htmlFor="editor-image-alt" className="form-label mb-1.5 block">Mô tả ảnh</label>
                <input
                  id="editor-image-alt"
                  autoFocus
                  value={pendingImage.alt}
                  onChange={(e) => setPendingImage({ ...pendingImage, alt: e.target.value })}
                  placeholder="Ví dụ: Bác sĩ gắn mắc cài cho bệnh nhân"
                  className="form-input"
                />
              </div>
              <button type="button" onClick={insertImage} className="btn btn-primary">Chèn ảnh</button>
              <button type="button" onClick={() => setPendingImage(null)} className="btn btn-secondary">Huỷ</button>
            </div>
          )}
        </div>
      )}
      <EditorContent editor={editor} />
      {error && <p id="article-content-error" className="px-5 pb-3 text-[12px] text-danger">{error}</p>}
    </div>
  );
}
