// Đọc JSON nội dung bài (TipTap) và dựng danh sách tiêu đề cho mục lục
import { toSlug } from "../../../utils/articleContent";

export interface TipTapNode {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  content?: TipTapNode[];
}

export interface TocItem {
  id: string;
  text: string;
  level: number;
}

// Đọc chuỗi JSON đã lưu; hỏng thì trả về doc rỗng để trang vẫn hiện được
export function parseDoc(json?: string): TipTapNode {
  if (!json) return { type: "doc", content: [] };
  try {
    const doc = JSON.parse(json) as TipTapNode;
    return doc && doc.type === "doc" ? doc : { type: "doc", content: [] };
  } catch {
    return { type: "doc", content: [] };
  }
}

function plainText(node: TipTapNode): string {
  if (node.type === "text") return node.text ?? "";
  return (node.content ?? []).map(plainText).join("");
}

// Lấy mọi tiêu đề H2, H3 theo thứ tự xuất hiện, sinh id không trùng để làm mục lục
export function buildHeadings(doc: TipTapNode): TocItem[] {
  const used = new Map<string, number>();
  const items: TocItem[] = [];
  const walk = (node: TipTapNode) => {
    if (node.type === "heading") {
      const text = plainText(node).trim();
      const base = toSlug(text) || "muc";
      const count = used.get(base) ?? 0;
      used.set(base, count + 1);
      items.push({ id: count === 0 ? base : `${base}-${count + 1}`, text, level: Number(node.attrs?.level ?? 2) });
      return;
    }
    (node.content ?? []).forEach(walk);
  };
  walk(doc);
  return items;
}
