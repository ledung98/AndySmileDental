// Kiểu dữ liệu module bài viết, khớp với DTO Backend (dto/response/article, dto/request/article)

import type { BadgeVariant } from '../components/ui/StatusBadge'

export type ArticleType = 'POST' | 'PAGE'
export type ArticleStatus = 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED' | 'HIDDEN'

// Nhãn và màu badge trạng thái bài viết, theo extended-rules 7.6
export const ARTICLE_STATUS_BADGE: Record<ArticleStatus, { label: string; variant: BadgeVariant }> = {
  DRAFT: { label: 'Nháp', variant: 'neutral' },
  PENDING_REVIEW: { label: 'Chờ duyệt', variant: 'warning' },
  PUBLISHED: { label: 'Đã đăng', variant: 'success' },
  HIDDEN: { label: 'Đã ẩn', variant: 'muted' },
}

export interface StaffBrief {
  staffId: string
  fullName: string
  staffType?: number
  avatarUrl?: string
  profileSlug?: string
  specialization?: string
}

export interface ArticleCategory {
  categoryId: string
  parentId?: string
  name: string
  slug: string
  description?: string
  icon?: string
  coverImageUrl?: string
  coverImageAlt?: string
  metaTitle?: string
  metaDescription?: string
  noindex?: boolean
  showInMenu?: boolean
  sortOrder?: number
  active?: boolean
  serviceId?: number
  serviceName?: string
  children: ArticleCategory[]
}

export interface ArticleCategoryRef {
  categoryId: string
  name: string
  slug: string
  serviceId?: number
}

export interface Article {
  articleId: string
  articleType: ArticleType
  title: string
  slug: string
  excerpt?: string
  coverImageUrl?: string
  coverImageAlt?: string
  readingMinutes?: number
  featured?: boolean
  publishedAt?: string
  updatedAt?: string
  category?: ArticleCategoryRef
  author?: StaffBrief
  // Chi tiết
  contentJson?: string
  medicalReviewer?: StaffBrief
  metaTitle?: string
  metaDescription?: string
  focusKeyword?: string
  ogImageUrl?: string
  canonicalUrl?: string
  noindex?: boolean
  related?: Article[]
  // Nội bộ
  status?: ArticleStatus
  reviewNote?: string
  viewCount?: number
  version?: number
  createdByAccountId?: string
  createdByName?: string
  createdAt?: string
}

export interface SaveArticleRequest {
  articleType?: ArticleType
  title: string
  slug?: string
  excerpt?: string
  contentJson: string
  categoryId?: string
  authorStaffId?: string
  medicalReviewerStaffId?: string
  coverImageUrl?: string
  coverImageAlt?: string
  metaTitle?: string
  metaDescription?: string
  focusKeyword?: string
  ogImageUrl?: string
  canonicalUrl?: string
  noindex?: boolean
  featured?: boolean
  version?: number
}

export interface SaveArticleCategoryRequest {
  parentId?: string
  serviceId?: number
  name: string
  slug?: string
  description?: string
  icon?: string
  coverImageUrl?: string
  coverImageAlt?: string
  metaTitle?: string
  metaDescription?: string
  noindex?: boolean
  showInMenu?: boolean
  sortOrder?: number
  active?: boolean
}

export interface ArticleSearchParams {
  type?: ArticleType
  status?: ArticleStatus
  categoryId?: string
  keyword?: string
  page?: number
  size?: number
}
