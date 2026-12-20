import { openReaderDatabase } from '../../miniapps/speed-reader/database'
import { usePomodoro } from '../../miniapps/pomodoro/store'
import { useTasks } from '../../miniapps/tasks/store'
import { useServices, SERVICES_KEY } from '../services/store'
import { preserveOtherLibraryEntries, projectBackup } from './projection'
import { setRestoring } from './restore-lock'

// These keys are part of the English application's existing backup format.
const localKeys = new Set([
  'mini.locale', 'mini.library', 'mini.wallpaper', 'el-dictation-history',
  'englishLabReaderSettings', 'englishLabSpeedReaderReadings',
  'englishLabReadAloudPrefs', 'englishLabReadAloudHistory',
  'fluentpath.pomodoro.v1', 'fluentpath.tasks.v1', SERVICES_KEY,
])
type ReaderRecord = Record<string, unknown>
export type Backup = {
  format: 'mini-backup'
  version: 1
  createdAt: string
  local: Record<string, string>
  // Retained as null for compatibility with existing backup readers.
  cartera: null
  reader: Record<string, ReaderRecord[]> | null
  media: null
}

const readStore = (db: IDBDatabase, name: string) => new Promise<ReaderRecord[]>((resolve, reject) => {
  const request = db.transaction(name, 'readonly').objectStore(name).getAll()
  request.onsuccess = () => resolve(request.result as ReaderRecord[])
  request.onerror = () => reject(request.error)
})
const blobData = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result))
  reader.onerror = () => reject(reader.error)
  reader.readAsDataURL(blob)
})
async function encode(value: unknown): Promise<unknown> {
  if (value instanceof Blob) return { __miniBlob: await blobData(value), type: value.type }
  if (Array.isArray(value)) return Promise.all(value.map(encode))
  if (value && typeof value === 'object') return Object.fromEntries(await Promise.all(Object.entries(value).map(async ([key, item]) => [key, await encode(item)])))
  return value
}
function decode(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(decode)
  if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>
    if (typeof object.__miniBlob === 'string') {
      const match = /^data:([^;,]*);base64,([A-Za-z0-9+/=]*)$/.exec(object.__miniBlob)
      if (!match) throw Error('The backup contains invalid audio.')
      const bytes = Uint8Array.from(atob(match[2]), char => char.charCodeAt(0))
      return new Blob([bytes], { type: match[1] })
    }
    return Object.fromEntries(Object.entries(object).map(([key, item]) => [key, decode(item)]))
  }
  return value
}

export async function createBackup(): Promise<Backup> {
  const local: Record<string, string> = {}
  for (const key of localKeys) {
    const value = localStorage.getItem(key)
    if (value !== null) local[key] = value
  }
  let reader: Backup['reader'] = null
  const db = await openReaderDatabase(false)
  if (db) {
    try {
      reader = {}
      for (const name of ['readings', 'audio']) {
        if (db.objectStoreNames.contains(name)) reader[name] = await encode(await readStore(db, name)) as ReaderRecord[]
      }
    } finally { db.close() }
  }
  return projectBackup({ format: 'mini-backup', version: 1, createdAt: new Date().toISOString(), local, cartera: null, reader, media: null })
}

export function parseBackup(text: string): Backup {
  const value: unknown = JSON.parse(text)
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('This file is not a compatible backup.')
  const input = value as Record<string, unknown>
  if (input.format !== 'mini-backup' || input.version !== 1 || typeof input.createdAt !== 'string' || !Number.isFinite(Date.parse(input.createdAt)) || !input.local || typeof input.local !== 'object' || Array.isArray(input.local)) throw Error('This file is not a compatible backup.')
  const local: Record<string, string> = {}
  for (const [key, item] of Object.entries(input.local)) {
    // Older combined backups can include data for other applications. Ignore it.
    if (!localKeys.has(key)) continue
    if (typeof item !== 'string') throw Error(`The data for ${key} is invalid.`)
    if (key === 'mini.locale') {
      if (!['es', 'en'].includes(item)) throw Error('The backup language is invalid.')
    } else {
      let decoded: unknown
      try { decoded = JSON.parse(item) } catch { throw Error(`The data for ${key} is invalid.`) }
      if (key === SERVICES_KEY) {
        const data = (decoded as { state?: unknown })?.state
        if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).some(name => !['dictionaryEnabled', 'translationEnabled'].includes(name)) || typeof (data as Record<string, unknown>).dictionaryEnabled !== 'boolean' || typeof (data as Record<string, unknown>).translationEnabled !== 'boolean') throw Error(`The data for ${key} is invalid.`)
      }
      if (key === 'fluentpath.tasks.v1' || key === 'fluentpath.pomodoro.v1') {
        if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)) throw Error(`The data for ${key} is invalid.`)
        const state = (decoded as { state?: unknown }).state
        if (!state || typeof state !== 'object' || Array.isArray(state)) throw Error(`The data for ${key} is invalid.`)
        const data = state as Record<string, unknown>
        if (key === 'fluentpath.tasks.v1') {
          if (!Array.isArray(data.tasks) || data.tasks.some(task => !task || typeof task !== 'object' || Array.isArray(task) || typeof task.id !== 'string' || typeof task.text !== 'string' || typeof task.done !== 'boolean' || typeof task.createdAt !== 'string' || (task.estimatedSessions !== undefined && (!Number.isInteger(task.estimatedSessions) || task.estimatedSessions < 1 || task.estimatedSessions > 99)))) throw Error(`The data for ${key} is invalid.`)
        } else {
          const minutes = (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 120
          const optionalText = (value: unknown) => value === undefined || value === null || typeof value === 'string'
          const optionalBoolean = (value: unknown) => value === undefined || typeof value === 'boolean'
          if (!['focus', 'break', 'longBreak'].includes(String(data.phase)) || !minutes(data.focusMinutes) || !minutes(data.breakMinutes) || (data.longBreakMinutes !== undefined && !minutes(data.longBreakMinutes)) || (data.longBreakInterval !== undefined && (typeof data.longBreakInterval !== 'number' || !Number.isInteger(data.longBreakInterval) || data.longBreakInterval < 1 || data.longBreakInterval > 20)) || typeof data.remainingMs !== 'number' || !Number.isFinite(data.remainingMs) || data.remainingMs < 0 || data.remainingMs > 120 * 60_000 || !(data.deadline === null || (typeof data.deadline === 'number' && Number.isFinite(data.deadline) && data.deadline >= 0)) || typeof data.completed !== 'number' || !Number.isSafeInteger(data.completed) || data.completed < 0 || !optionalText(data.selectedTaskId) || !optionalText(data.sessionTaskId) || !optionalText(data.sessionTaskTitle) || !optionalBoolean(data.sessionStarted) || !optionalBoolean(data.soundEnabled) || !optionalBoolean(data.notificationsEnabled)) throw Error(`The data for ${key} is invalid.`)
          if (data.history !== undefined && (!Array.isArray(data.history) || data.history.some(session => !session || typeof session !== 'object' || Array.isArray(session) || typeof session.id !== 'string' || !(session.taskId === null || typeof session.taskId === 'string') || !(session.taskTitle === null || typeof session.taskTitle === 'string') || typeof session.completedAt !== 'string' || !Number.isFinite(Date.parse(session.completedAt)) || !minutes(session.durationMinutes)))) throw Error(`The data for ${key} is invalid.`)
        }
      }
    }
    local[key] = item
  }
  let reader: Backup['reader'] = null
  if (input.reader !== null && input.reader !== undefined) {
    if (!input.reader || typeof input.reader !== 'object' || Array.isArray(input.reader) || Object.keys(input.reader).some(key => !['readings', 'audio'].includes(key))) throw Error('The reading library is invalid.')
    reader = input.reader as Record<string, ReaderRecord[]>
    for (const records of Object.values(reader)) {
      if (!Array.isArray(records) || records.some(record => !record || typeof record !== 'object' || Array.isArray(record) || typeof record.id !== 'string')) throw Error('The reading library contains invalid records.')
      decode(records)
    }
  }
  return projectBackup({ format: 'mini-backup', version: 1, createdAt: input.createdAt, local, cartera: null, reader, media: null })
}

export async function restoreBackup(backup: Backup) {
  // Revalidate and project even when called without parseBackup by a future caller.
  const safe = parseBackup(JSON.stringify(backup))
  const entries = Object.entries(safe.local)
  for (const entry of entries) if (entry[0] === 'mini.library') entry[1] = preserveOtherLibraryEntries(entry[1], localStorage.getItem(entry[0]))
  const previous = new Map(entries.map(([key]) => [key, localStorage.getItem(key)]))
  setRestoring(true)
  try {
    for (const [key, value] of entries) localStorage.setItem(key, value)
    if (safe.reader) {
      const db = await openReaderDatabase(true)
      if (!db) throw Error('Could not open the Speed Reader library.')
      try {
        const names = Object.keys(safe.reader)
        if (names.some(name => !db.objectStoreNames.contains(name))) throw Error('The Speed Reader library is not ready for import.')
        if (names.length) await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(names, 'readwrite')
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
          tx.onabort = () => reject(tx.error || new Error('Could not import the library.'))
          for (const name of names) for (const record of safe.reader![name]) tx.objectStore(name).put(decode(record))
        })
      } finally { db.close() }
    }
    await Promise.all([usePomodoro.persist.rehydrate(), useTasks.persist.rehydrate(), useServices.persist.rehydrate()])
  } catch (error) {
    for (const [key, value] of previous) value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value)
    await Promise.all([usePomodoro.persist.rehydrate(), useTasks.persist.rehydrate(), useServices.persist.rehydrate()])
    throw error
  } finally { setRestoring(false) }
}
export function downloadBackup(backup: Backup) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `fluentpath-backup-${new Date().toLocaleDateString('en-CA')}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
