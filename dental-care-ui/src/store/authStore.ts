import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// Kiểu dữ liệu cho auth state
interface AuthState {
  accountId: string | null
  role: 'ADMIN' | 'DOCTOR' | 'PATIENT' | 'RECEPTIONIST' | null
  isAuthenticated: boolean
  // Lưu thông tin đăng nhập sau khi login thành công
  setAuth: (accountId: string, role: 'ADMIN' | 'DOCTOR' | 'PATIENT' | 'RECEPTIONIST') => void
  // Xoá thông tin đăng nhập khi logout
  clearAuth: () => void
}

const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accountId: null,
      role: null,
      isAuthenticated: false,

      setAuth: (accountId, role) =>
        set({ accountId, role, isAuthenticated: true }),

      clearAuth: () =>
        set({ accountId: null, role: null, isAuthenticated: false }),
    }),
    {
      name: 'andy-auth', // key trong localStorage
      storage: {
        getItem: (key) => {
          const value = localStorage.getItem(key)
          return value ? JSON.parse(value) : null
        },
        setItem: (key, value) =>
          localStorage.setItem(key, JSON.stringify(value)),
        removeItem: (key) => localStorage.removeItem(key),
      },
    }
  )
)

export default useAuthStore

