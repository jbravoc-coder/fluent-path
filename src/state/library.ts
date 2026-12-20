import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const PREINSTALLED = ['speed-reader', 'dictation', 'pomodoro', 'tasks', 'translator', 'sentence-practice']

interface LibraryState {
  installed: string[]
  opens: Record<string, number>
  startupApp: string | null
  setStartupApp: (id: string | null) => void
  install: (id: string) => void
  uninstall: (id: string) => void
  isInstalled: (id: string) => boolean
  markOpened: (id: string) => void
  reset: () => void
}

/**
 * "Biblioteca" local: qué apps tiene a mano el usuario en su home.
 * Es el equivalente a las apps instaladas de Play Store, pero sin APK:
 * la app vive en el catálogo y "instalar" la fija en el home del dispositivo.
 */
export const useLibrary = create<LibraryState>()(
  persist(
    (set, get) => ({
      installed: [...PREINSTALLED],
      opens: {},
      startupApp: null,
      setStartupApp: (id) => set({ startupApp: id }),
      install: (id) => {
        if (get().installed.includes(id)) return
        set((s) => ({ installed: [...s.installed, id] }))
      },
      uninstall: (id) =>
        set((s) => ({ installed: s.installed.filter((x) => x !== id) })),
      isInstalled: (id) => get().installed.includes(id),
      markOpened: (id) =>
        set((s) => ({ opens: { ...s.opens, [id]: (s.opens[id] ?? 0) + 1 } })),
      reset: () => set({ installed: [...PREINSTALLED], opens: {} }),
    }),
    { name: 'mini.library', version: 1 },
  ),
)
