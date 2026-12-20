import type { parseBackup } from './backup'

type Backup = ReturnType<typeof parseBackup>
const allowed = new Set(['mini.locale','mini.library','mini.wallpaper','el-dictation-history','englishLabReaderSettings','englishLabSpeedReaderReadings','englishLabReadAloudPrefs','englishLabReadAloudHistory','fluentpath.pomodoro.v1','fluentpath.tasks.v1','fluentpath.services.v1'])
const appIds = new Set(['speed-reader','dictation','pomodoro','tasks','translator','sentence-practice'])
/** Extract this application's data from either a legacy Mini backup or its own backup. */
export function projectBackup(backup: Backup): Backup {
  const local = Object.fromEntries(Object.entries(backup.local).filter(([key]) => allowed.has(key)))
  if (local['mini.library']) {
    const saved = JSON.parse(local['mini.library'])
    if (saved?.state && typeof saved.state === 'object' && !Array.isArray(saved.state)) {
      const state = saved.state
      state.installed = Array.isArray(state.installed) ? state.installed.filter((id: unknown) => typeof id === 'string' && appIds.has(id)) : []
      state.startupApp = typeof state.startupApp === 'string' && appIds.has(state.startupApp) ? state.startupApp : null
      if (state.opens && typeof state.opens === 'object' && !Array.isArray(state.opens)) state.opens = Object.fromEntries(Object.entries(state.opens).filter(([id]) => appIds.has(id)))
    }
    local['mini.library'] = JSON.stringify(saved)
  }
  return {...backup, local, cartera: null, reader: backup.reader, media: null}
}

/** Preserve existing entries outside this app when restoring a shared legacy library. */
export function preserveOtherLibraryEntries(incoming: string, existing: string | null): string {
  if (!existing) return incoming
  try {
    const next = JSON.parse(incoming)
    const previous = JSON.parse(existing)
    if (!next?.state || typeof next.state !== 'object' || !previous?.state || typeof previous.state !== 'object') return incoming
    const oldState = previous.state
    const newState = next.state
    const oldInstalled = Array.isArray(oldState.installed) ? oldState.installed.filter((id: unknown) => typeof id === 'string' && !appIds.has(id)) : []
    const newInstalled = Array.isArray(newState.installed) ? newState.installed : []
    const oldOpens = oldState.opens && typeof oldState.opens === 'object' && !Array.isArray(oldState.opens)
      ? Object.fromEntries(Object.entries(oldState.opens).filter(([id]) => !appIds.has(id))) : {}
    next.state = {
      ...oldState,
      ...newState,
      installed: [...new Set([...newInstalled, ...oldInstalled])],
      opens: { ...oldOpens, ...(newState.opens && typeof newState.opens === 'object' && !Array.isArray(newState.opens) ? newState.opens : {}) },
    }
    return JSON.stringify(next)
  } catch { return incoming }
}
