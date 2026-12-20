import type { parseBackup } from './backup'

type Backup = ReturnType<typeof parseBackup>
const allowed = new Set(['mini.locale','mini.library','mini.wallpaper','el-dictation-history','englishLabReaderSettings','englishLabSpeedReaderReadings','englishLabReadAloudPrefs','englishLabReadAloudHistory'])
const appIds = new Set(['speed-reader','dictation'])
/** Extract this application's data from either a legacy Mini backup or its own backup. */
export function projectBackup(backup: Backup): Backup {
  const local = Object.fromEntries(Object.entries(backup.local).filter(([key]) => allowed.has(key)))
  if (local['mini.library']) {
    const saved = JSON.parse(local['mini.library'])
    if (saved?.state && typeof saved.state === 'object') {
      const state = saved.state
      state.installed = Array.isArray(state.installed) ? state.installed.filter((id: unknown) => typeof id === 'string' && appIds.has(id)) : []
      state.startupApp = typeof state.startupApp === 'string' && appIds.has(state.startupApp) ? state.startupApp : null
      if (state.opens && typeof state.opens === 'object' && !Array.isArray(state.opens)) state.opens = Object.fromEntries(Object.entries(state.opens).filter(([id]) => appIds.has(id)))
    }
    local['mini.library'] = JSON.stringify(saved)
  }
  return {...backup, local, cartera: null, reader: backup.reader, media: null}
}
