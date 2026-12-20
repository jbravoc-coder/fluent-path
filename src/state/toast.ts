import { create } from 'zustand'

interface ToastState {
  message: string | null
  tone: 'ok' | 'info'
  show: (message: string, tone?: 'ok' | 'info') => void
  hide: () => void
}

export const useToast = create<ToastState>((set) => ({
  message: null,
  tone: 'ok',
  show: (message, tone = 'ok') => set({ message, tone }),
  hide: () => set({ message: null }),
}))
