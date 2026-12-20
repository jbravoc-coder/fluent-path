import { create } from 'zustand'

type Locale = 'es' | 'en'
const key = 'mini.locale'
function initialLocale(): Locale {
  try { return localStorage.getItem(key) === 'en' ? 'en' : 'es' } catch { return 'es' }
}
export const useLocale = create<{ locale: Locale; setLocale: (locale: Locale) => void }>((set) => ({
  locale: initialLocale(),
  setLocale: (locale) => { try { localStorage.setItem(key, locale) } catch {} ; set({ locale }) },
}))
