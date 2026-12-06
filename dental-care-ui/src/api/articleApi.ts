import api from './axios'
import type { ApiResponse, PageResponse } from '../types/common'
import type {
  Article,
  ArticleCategory,
  ArticleSearchParams,
  SaveArticleCategoryRequest,
  SaveArticleRequest,
  StaffBrief,
} from '../types/article'

// Nội bộ (Admin và lễ tân): danh sách bài, lễ tân chỉ nhận bài mình tạo
export const searchStaffArticles = (params: ArticleSearchParams) =>
  api.get<ApiResponse<PageResponse<Article>>>('/staff/articles', { params })

// Nội bộ: chi tiết bài cho màn hình soạn
export const getStaffArticle = (articleId: string) =>
  api.get<ApiResponse<Article>>(`/staff/articles/${articleId}`)

// Nội bộ: tạo bài Nháp
export const createArticle = (data: SaveArticleRequest) =>
  api.post<ApiResponse<Article>>('/staff/articles', data)

// Nội bộ: sửa bài, cần version đang mở
export const updateArticle = (articleId: string, data: SaveArticleRequest) =>
  api.put<ApiResponse<Article>>(`/staff/articles/${articleId}`, data)

// Lễ tân gửi bài cho Admin duyệt
export const submitArticle = (articleId: string) =>
  api.post<ApiResponse<Article>>(`/staff/articles/${articleId}/submit`)

// Upload ảnh dùng trong bài, trả về link https
export const uploadArticleImage = (file: File) => {
  const form = new FormData()
  form.append('file', file)
  return api.post<ApiResponse<{ url: string }>>('/staff/articles/images', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

// Nhân viên đang làm việc để chọn tác giả, bác sĩ thẩm định
export const getArticleAuthors = () =>
  api.get<ApiResponse<StaffBrief[]>>('/staff/articles/authors')

// Cây danh mục đầy đủ để chọn khi soạn bài
export const getStaffArticleCategories = () =>
  api.get<ApiResponse<ArticleCategory[]>>('/staff/articles/categories')

// Admin: đăng ngay (publishAt bỏ trống) hoặc hẹn giờ
export const publishArticle = (articleId: string, publishAt?: string) =>
  api.post<ApiResponse<Article>>(`/admin/articles/${articleId}/publish`, publishAt ? { publishAt } : {})

// Admin: trả bài chờ duyệt về Nháp kèm lý do
export const rejectArticle = (articleId: string, note: string) =>
  api.post<ApiResponse<Article>>(`/admin/articles/${articleId}/reject`, { note })

// Admin: ẩn bài đã đăng
export const hideArticle = (articleId: string) =>
  api.post<ApiResponse<Article>>(`/admin/articles/${articleId}/hide`)

// Admin: xoá mềm bài
export const deleteArticle = (articleId: string) =>
  api.delete<ApiResponse<void>>(`/admin/articles/${articleId}`)

// Admin: cây danh mục đầy đủ
export const getAdminArticleCategories = () =>
  api.get<ApiResponse<ArticleCategory[]>>('/admin/article-categories')

// Admin: tạo danh mục
export const createArticleCategory = (data: SaveArticleCategoryRequest) =>
  api.post<ApiResponse<ArticleCategory>>('/admin/article-categories', data)

// Admin: sửa danh mục
export const updateArticleCategory = (categoryId: string, data: SaveArticleCategoryRequest) =>
  api.put<ApiResponse<ArticleCategory>>(`/admin/article-categories/${categoryId}`, data)

// Admin: xoá mềm danh mục
export const deleteArticleCategory = (categoryId: string) =>
  api.delete<ApiResponse<void>>(`/admin/article-categories/${categoryId}`)
