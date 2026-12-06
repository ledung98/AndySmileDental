// Kiểu dữ liệu nội bộ của trang soạn bài

export interface ArticleForm {
  title: string;
  slug: string;
  excerpt: string;
  categoryId: string;
  authorStaffId: string;
  medicalReviewerStaffId: string;
  coverImageUrl: string;
  coverImageAlt: string;
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  noindex: boolean;
  featured: boolean;
}

export type FormErrors = Partial<Record<"title" | "categoryId" | "coverImageAlt" | "content", string>>;

export type SetField = <K extends keyof ArticleForm>(key: K, value: ArticleForm[K]) => void;

export const EMPTY_FORM: ArticleForm = {
  title: "",
  slug: "",
  excerpt: "",
  categoryId: "",
  authorStaffId: "",
  medicalReviewerStaffId: "",
  coverImageUrl: "",
  coverImageAlt: "",
  metaTitle: "",
  metaDescription: "",
  focusKeyword: "",
  noindex: false,
  featured: false,
};

// Giới hạn khuyến nghị cho SEO, chỉ cảnh báo, không chặn lưu
export const META_TITLE_LIMIT = 60;
export const META_DESCRIPTION_LIMIT = 155;

// Ảnh cho phép upload, khớp với FileStorageServiceImpl (jpg, jpeg, png, webp; tối đa 5MB)
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

// Kiểm tra link dùng chung với trang công khai
export { isSafeLink } from "../../../utils/articleContent";

// Kiểm tra file ảnh trước khi upload; trả về câu lỗi hoặc chuỗi rỗng
export function validateImageFile(file: File) {
  if (!IMAGE_TYPES.includes(file.type)) return "Chọn ảnh định dạng JPG, PNG hoặc WEBP";
  if (file.size > IMAGE_MAX_BYTES) return "Chọn ảnh nhỏ hơn 5MB";
  return "";
}
