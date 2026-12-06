// Tiện ích nội dung bài viết dùng chung cho trang soạn và trang công khai

// Link hợp lệ, cùng quy tắc với ArticleContentProcessor.isSafeLink ở Backend
export function isSafeLink(href: string) {
  const h = href.trim().toLowerCase();
  if (h.startsWith("/") && !h.startsWith("//")) return true;
  return h.startsWith("https://") || h.startsWith("http://") || h.startsWith("mailto:") || h.startsWith("tel:");
}

// Sinh slug tiếng Việt không dấu, cùng quy tắc với SlugUtil.toSlug ở Backend (dùng làm id cho mục lục)
export function toSlug(input: string) {
  return input
    .trim()
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Ngày dạng dd/MM/yyyy cho trang công khai
export function formatDate(value?: string) {
  if (!value) return "";
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}
