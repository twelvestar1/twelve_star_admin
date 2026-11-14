export const APP_CONFIG = {
  name: '12 Star Learning',
  shortName: '12 STAR',
  consoleName: '12 Star Admin',
  tagline: 'Staff console',
  logoMark: '/brand/logo-mark.png',
  logoMarkLight: '/brand/logo-mark-light.png',
  mainAppUrl:
    (import.meta.env.VITE_MAIN_APP_URL as string | undefined) ??
    'http://localhost:5173',
} as const
