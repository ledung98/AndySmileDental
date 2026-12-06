import api from './axios'
import type { ApiResponse, PageResponse } from '../types/common'
import type { Article, ArticleCategory } from '../types/article'

// Công khai: bài đã đăng, lọc theo slug danh mục (danh mục cha gồm cả bài của danh mục con)
export const getPublicArticles = (params: { category?: string; page?: number; size?: number }) =>
  api.get<ApiResponse<PageResponse<Article>>>('/public/articles', { params })

// Công khai: chi tiết bài kèm tối đa 3 bài cùng danh mục
export const getPublicArticle = (slug: string) =>
  api.get<ApiResponse<Article>>(`/public/articles/${encodeURIComponent(slug)}`)

// Công khai: ghi một lượt xem, lỗi thì bỏ qua
export const recordArticleView = (slug: string) =>
  api.post<ApiResponse<void>>(`/public/articles/${encodeURIComponent(slug)}/view`)

// Công khai: cây danh mục đang bật
export const getPublicArticleCategories = () =>
  api.get<ApiResponse<ArticleCategory[]>>('/public/article-categories')

// Công khai: một danh mục đang bật kèm danh mục con
export const getPublicArticleCategory = (slug: string) =>
  api.get<ApiResponse<ArticleCategory>>(`/public/article-categories/${encodeURIComponent(slug)}`)

// Công khai: trang tĩnh đã đăng (gioi-thieu, chinh-sach...)
export const getPublicPage = (slug: string) =>
  api.get<ApiResponse<Article>>(`/public/pages/${encodeURIComponent(slug)}`)
