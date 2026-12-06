// Hiển thị nội dung bài (JSON của TipTap) thành phần tử React.
// Không dùng innerHTML: chỉ dựng các loại node đã biết, link kiểm lại bằng isSafeLink, ảnh chỉ nhận https
import { Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { isSafeLink } from "../../../utils/articleContent";
import type { TipTapNode, TocItem } from "./articleDoc";

function renderText(node: TipTapNode, key: number): ReactNode {
  let el: ReactNode = node.text ?? "";
  for (const mark of node.marks ?? []) {
    switch (mark.type) {
      case "bold":
        el = <strong>{el}</strong>;
        break;
      case "italic":
        el = <em>{el}</em>;
        break;
      case "underline":
        el = <u>{el}</u>;
        break;
      case "strike":
        el = <s>{el}</s>;
        break;
      case "code":
        el = <code>{el}</code>;
        break;
      case "link": {
        const href = String(mark.attrs?.href ?? "");
        if (!isSafeLink(href)) break;
        el = href.startsWith("/")
          ? <Link to={href}>{el}</Link>
          : <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">{el}</a>;
        break;
      }
      default:
        break;
    }
  }
  return <Fragment key={key}>{el}</Fragment>;
}

interface ArticleContentProps {
  doc: TipTapNode;
  headings: TocItem[];
  className?: string;
}

export default function ArticleContent({ doc, headings, className = "" }: ArticleContentProps) {
  // Tiêu đề được đánh id theo đúng thứ tự buildHeadings đã duyệt
  let headingIndex = 0;

  const renderNode = (node: TipTapNode, key: number): ReactNode => {
    const children = () => (node.content ?? []).map(renderNode);
    switch (node.type) {
      case "text":
        return renderText(node, key);
      case "paragraph":
        return <p key={key}>{children()}</p>;
      case "heading": {
        const id = headings[headingIndex++]?.id;
        return Number(node.attrs?.level) === 3
          ? <h3 key={key} id={id}>{children()}</h3>
          : <h2 key={key} id={id}>{children()}</h2>;
      }
      case "bulletList":
        return <ul key={key}>{children()}</ul>;
      case "orderedList":
        return <ol key={key} start={Number(node.attrs?.start ?? 1)}>{children()}</ol>;
      case "listItem":
        return <li key={key}>{children()}</li>;
      case "blockquote":
        return <blockquote key={key}>{children()}</blockquote>;
      case "hardBreak":
        return <br key={key} />;
      case "horizontalRule":
        return <hr key={key} />;
      case "codeBlock":
        return <pre key={key}><code>{children()}</code></pre>;
      case "image": {
        const src = String(node.attrs?.src ?? "");
        if (!src.startsWith("https://")) return null;
        return <img key={key} src={src} alt={String(node.attrs?.alt ?? "")} loading="lazy" decoding="async" />;
      }
      default:
        // Loại node lạ: vẫn hiện phần chữ bên trong thay vì bỏ mất nội dung
        return <Fragment key={key}>{children()}</Fragment>;
    }
  };

  return <div className={`article-content ${className}`}>{(doc.content ?? []).map(renderNode)}</div>;
}
