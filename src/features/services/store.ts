import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { isRestoring } from '../backup/restore-lock'

export const SERVICES_KEY = 'fluentpath.services.v1'
type ServicePreferences = {
  dictionaryEnabled: boolean
  translationEnabled: boolean
  setDictionaryEnabled: (enabled: boolean) => void
  setTranslationEnabled: (enabled: boolean) => void
}
export const useServices = create<ServicePreferences>()(persist(set => ({
  dictionaryEnabled: true,
  translationEnabled: true,
  setDictionaryEnabled: enabled => { if (!isRestoring()) set({ dictionaryEnabled: enabled }) },
  setTranslationEnabled: enabled => { if (!isRestoring()) set({ translationEnabled: enabled }) },
}), { name: SERVICES_KEY, partialize: ({ dictionaryEnabled, translationEnabled }) => ({ dictionaryEnabled, translationEnabled }) }))

/** API keys are deliberately kept in memory only and are never included in backups. */
type ProviderFamily = 'groq' | 'deepseek'
type SessionKeys = { keys: Record<ProviderFamily, string>; setKey: (provider: ProviderFamily, value: string) => void; clearKeys: () => void }
export const useServiceKeys = create<SessionKeys>()(set => ({
  keys: { groq: '', deepseek: '' },
  setKey: (provider, value) => set(state => ({ keys: { ...state.keys, [provider]: value } })),
  clearKeys: () => set({ keys: { groq: '', deepseek: '' } }),
}))
export const providerFamily = (provider: string): ProviderFamily => provider.startsWith('deepseek') ? 'deepseek' : 'groq'

// Keep preferences consistent across open tabs without sharing session keys.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', event => { if (event.key === SERVICES_KEY || event.key === null) void useServices.persist.rehydrate() })
}
