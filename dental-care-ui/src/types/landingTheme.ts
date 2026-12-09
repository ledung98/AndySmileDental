// Khớp LandingThemeResponse.java và UpdateLandingThemeRequest.java của BE
export type LandingThemeName = 'default' | 'christmas' | 'tet'

export interface LandingTheme {
  theme: LandingThemeName
  // Bật hiệu ứng tuyết, hoa mai, hoa đào rơi
  fall: boolean
  // Bật trang trí (đèn lồng, lì xì, Santa, đèn dây)
  deco: boolean
  // Mật độ hạt rơi, 30 đến 160 (phần trăm)
  density: number
}

export type UpdateLandingThemeRequest = LandingTheme
