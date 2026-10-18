import axiosInstance from './axios'

// Gọi API đăng ký tài khoản mới, BE sẽ gửi OTP về email
export const register = (data: {
  phoneNumber: string
  email: string
  password: string
}) => axiosInstance.post('/auth/register', data)

// Xác thực OTP sau khi đăng ký
export const verifyOtp = (data: {
  phoneNumber: string
  otp: string
}) => axiosInstance.post('/auth/verify-otp', data)

// Đăng nhập bằng số điện thoại hoặc email
export const login = (data: {
  identifier: string
  password: string
}) => axiosInstance.post('/auth/login', data)

// Đăng xuất, BE sẽ xoá cookie JWT
export const logout = () => axiosInstance.post('/auth/logout')

// Đăng nhập bằng Google OAuth2 — gửi id_token lên BE để verify và phát JWT
export const googleLogin = (data: { idToken: string }) =>
  axiosInstance.post('/auth/google-login', data)

// Bổ sung thông tin còn thiếu sau khi đăng ký Google (số điện thoại, ngày sinh, giới tính)
export const completeProfile = (data: {
  phoneNumber: string
  dateOfBirth: string
  gender: number
}) => axiosInstance.patch('/auth/complete-profile', data)

