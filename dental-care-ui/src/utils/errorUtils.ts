// Lấy message lỗi từ response Axios hoặc fallback về default
export function getErrorMessage(err: unknown, fallback = 'Có lỗi xảy ra'): string {
  const e = err as { response?: { data?: { message?: string } } }
  return e?.response?.data?.message || fallback
}

