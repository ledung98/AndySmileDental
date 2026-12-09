import axios from 'axios'
import { toast } from 'sonner'
import useAuthStore from '../store/authStore'
import { withRedirect } from '../utils/authRedirect'

// Instance Axios dùng chung toàn app, base URL trỏ về BE Spring Boot
const axiosInstance = axios.create({
  baseURL: '/api',
  withCredentials: true, // gửi httpOnly cookie JWT theo mỗi request
  headers: {
    'Content-Type': 'application/json',
  },
})

// Cờ tránh redirect/toast nhiều lần khi nhiều request cùng rớt lỗi gần nhau
let sessionExpiredHandled = false
let serviceUnavailableHandled = false

// Interceptor response:
// - 401: phiên đăng nhập hết hạn, xoá auth và redirect về /login
// - 403: giữ nguyên phiên để màn hình hiện tại báo thiếu quyền và refetch dữ liệu
// - 502/503: server không phản hồi hoặc đang bảo trì → redirect về /service-unavailable
// - Network Error (error.response === undefined): mất kết nối hoàn toàn → redirect về /service-unavailable
// Các lỗi còn lại (400, 404, 409, 500...) để từng trang tự xử lý bằng toast.error()
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status

    // Chỉ 401 mới chứng minh phiên đăng nhập không còn hợp lệ.
    if (status === 401) {
      useAuthStore.getState().clearAuth()
      if (!sessionExpiredHandled) {
        sessionExpiredHandled = true
        toast.warning('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại')
        setTimeout(() => {
          sessionExpiredHandled = false
        }, 3000)
      }
      // Mang theo trang đang xem để đăng nhập lại xong quay về đúng chỗ (bỏ qua nếu đang ở trang xác thực)
      const { pathname, search } = window.location
      window.location.href = withRedirect('/login', `${pathname}${search}`)
      return Promise.reject(error)
    }

    // Server không khả dụng hoặc mất kết nối hoàn toàn
    const isServerDown = status === 502 || status === 503
    const isNetworkError = !error.response && error.request
    if ((isServerDown || isNetworkError) && !serviceUnavailableHandled) {
      serviceUnavailableHandled = true
      setTimeout(() => {
        serviceUnavailableHandled = false
      }, 5000)
      window.location.href = '/service-unavailable'
      return Promise.reject(error)
    }

    return Promise.reject(error)
  }
)

export default axiosInstance
