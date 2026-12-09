import { create } from 'zustand'
import { getLandingTheme } from '../api/landingThemeApi'
import type { LandingTheme } from '../types/landingTheme'

// Giao diện mặc định dùng khi chưa tải xong hoặc tải lỗi
export const DEFAULT_LANDING_THEME: LandingTheme = { theme: 'default', fall: true, deco: true, density: 100 }

interface LandingThemeState {
  theme: LandingTheme
  status: 'idle' | 'loading' | 'done'
  // Tải theme công khai một lần cho cả phiên; lỗi thì giữ giao diện mặc định
  load: () => void
}

// Dùng chung cho trang chủ và nút đặt lịch nổi ở các trang công khai, để cả hai đổi theme cùng lúc
export const useLandingThemeStore = create<LandingThemeState>((set, get) => ({
  theme: DEFAULT_LANDING_THEME,
  status: 'idle',
  load: () => {
    if (get().status !== 'idle') return
    set({ status: 'loading' })
    getLandingTheme()
      .then((res) => set({ theme: res.data.data ?? DEFAULT_LANDING_THEME, status: 'done' }))
      .catch(() => set({ status: 'done' }))
  },
}))
