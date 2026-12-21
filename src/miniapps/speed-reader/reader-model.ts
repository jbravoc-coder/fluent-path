/** Pure reading operations shared by the React reader and library. */
export function tokenize(text: string): string[] { return text.trim().match(/\S+/g) || [] }
export function plainPassage(text: string): string {
  return text.split(/(\n\s*\n)/).map(part => part.replace(/\*\*(.+?)\*\*/gs, '$1')).join('')
}
export function sameSpokenText(first: string, second: string): boolean { return plainPassage(first) === plainPassage(second) }

export type ReaderSettings = {
  aiProvider: string
  speed: string
  group: string
  font: string
  pause: string
  voiceEngine: string
  kokoroVoice: string
  dark: boolean
  theme: string
  readingFont: string
  matchAudioLength: boolean
  defaultReadingId?: string
  [key: string]: unknown
}
export const DEFAULT_SETTINGS: ReaderSettings = {
  aiProvider: 'groq', speed: '100', group: 'scroll', font: '54', pause: '0.5',
  voiceEngine: 'off', kokoroVoice: 'af_heart', dark: false, theme: 'paper',
  readingFont: 'serif', matchAudioLength: false,
}
export const SETTINGS_KEY = 'englishLabReaderSettings'
export function loadSettings(): ReaderSettings {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null')
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return { ...DEFAULT_SETTINGS }
    const old = saved as Partial<ReaderSettings>
    return { ...DEFAULT_SETTINGS, ...old, theme: old.theme || (old.dark ? 'forest' : DEFAULT_SETTINGS.theme) }
  } catch { return { ...DEFAULT_SETTINGS } }
}
export function saveSettings(settings: ReaderSettings): void { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)) }

/** Update reader appearance or provider while preserving old and unknown settings. */
export function saveReaderAppearance(patch: Partial<Pick<ReaderSettings, 'theme' | 'dark' | 'readingFont' | 'font' | 'aiProvider' | 'defaultReadingId'>>): ReaderSettings {
  const raw = localStorage.getItem(SETTINGS_KEY)
  const saved: unknown = raw === null ? {} : JSON.parse(raw)
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) throw new Error('Saved reader settings could not be read. Restore a backup before changing them.')
  const old = saved as Partial<ReaderSettings>
  const settings = { ...DEFAULT_SETTINGS, ...old, theme: old.theme || (old.dark ? 'forest' : DEFAULT_SETTINGS.theme), ...patch }
  saveSettings(settings)
  return settings
}


/** Each reading can restore its own pace, but appearance and AI provider are global. */
export function settingsForReading(current: ReaderSettings, saved: unknown): ReaderSettings {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return current
  return { ...current, ...(saved as Partial<ReaderSettings>), theme: current.theme, dark: current.dark, readingFont: current.readingFont, aiProvider: current.aiProvider, defaultReadingId: current.defaultReadingId }
}
export function groupInterval(words: string[], index: number, size: number, speed: number, pause: number): number {
  const start = index * size, end = Math.min(start + size, words.length)
  const current = words[end - 1] || ''
  const base = 60000 / speed * (end - start)
  if (/[.!?][”’"')\]]*$/.test(current)) return base * (1 + .8 * pause)
  if (/[,;:][”’"')\]]*$/.test(current)) return base * (1 + .35 * pause)
  return base
}
