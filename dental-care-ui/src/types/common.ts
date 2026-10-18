// Wrapper response chung — khớp với ApiResponse.java BE
export interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
}

// Wrapper phân trang — khớp với PageResponse.java BE
export interface PageResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  last: boolean
}
