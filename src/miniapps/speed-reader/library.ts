import { openReaderDatabase } from './database'

// Keep all unknown fields so libraries created by older releases round-trip.
export type Reading = { id: string; updatedAt?: number; [key: string]: unknown }
export type ReadingAudio = { id: string; blob: Blob; timings?: unknown; [key: string]: unknown }
export type ReadingUpdate = Reading & { audioBlob?: Blob; audioMarks?: unknown; clearAudio?: boolean }
export const BACKUP_KEY = 'englishLabSpeedReaderReadings'

export function readReadingBackup(): Reading[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(BACKUP_KEY) || '[]')
    return Array.isArray(value) ? value.filter((item): item is Reading => !!item && typeof item.id === 'string') : []
  } catch { return [] }
}

export function writeReadingBackup(readings: Reading[]): void {
  localStorage.setItem(BACKUP_KEY, JSON.stringify(readings))
}

export function upsertReadingBackup(record: ReadingUpdate): void {
  const clean = { ...record }
  delete clean.audioBlob
  delete clean.audioMarks
  delete clean.clearAudio
  writeReadingBackup([...readReadingBackup().filter(item => item.id !== clean.id), clean])
}

export async function listAvailableReadings(): Promise<Reading[]> {
  const readings = new Map(readReadingBackup().map(item => [item.id, item]))
  try {
    for (const item of await listReadings()) {
      const saved = readings.get(item.id)
      if (!saved || (item.updatedAt ?? 0) >= (saved.updatedAt ?? 0)) readings.set(item.id, item)
    }
  } catch { /* The localStorage copy may still be available. */ }
  return [...readings.values()].sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persisted() || await navigator.storage.persist()
  } catch { /* Persistence is optional. */ }
  return false
}

async function withDatabase<T>(action: (db: IDBDatabase) => Promise<T>): Promise<T> {
  const db = await openReaderDatabase()
  if (!db) throw new Error('Could not open the local reading library.')
  try { return await action(db) } finally { db.close() }
}

function read<T>(db: IDBDatabase, store: string, id?: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const objectStore = db.transaction(store, 'readonly').objectStore(store)
    const request = id === undefined ? objectStore.getAll() : objectStore.get(id)
    request.onsuccess = () => resolve(request.result as T)
    request.onerror = () => reject(request.error)
  })
}

export function listReadings(): Promise<Reading[]> {
  return withDatabase(async db => (await read<Reading[]>(db, 'readings'))
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)))
}

export function getReading(id: string): Promise<Reading | undefined> {
  return withDatabase(db => read<Reading | undefined>(db, 'readings', id))
}

export function getReadingAudio(id: string): Promise<ReadingAudio | undefined> {
  return withDatabase(db => read<ReadingAudio | undefined>(db, 'audio', id))
}

export function saveReading(record: ReadingUpdate): Promise<void> {
  return withDatabase(db => new Promise((resolve, reject) => {
    const tx = db.transaction(['readings', 'audio'], 'readwrite')
    const metadata = { ...record }
    delete metadata.audioBlob
    delete metadata.audioMarks
    delete metadata.clearAudio
    tx.objectStore('readings').put(metadata)
    if (record.audioBlob) tx.objectStore('audio').put({ id: record.id, blob: record.audioBlob, timings: record.audioMarks })
    else if (record.clearAudio) tx.objectStore('audio').delete(record.id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('Could not save the reading.'))
    tx.onabort = () => reject(tx.error ?? new Error('Save cancelled.'))
  }))
}

export function removeReading(id: string): Promise<void> {
  return withDatabase(db => new Promise((resolve, reject) => {
    const tx = db.transaction(['readings', 'audio'], 'readwrite')
    tx.objectStore('readings').delete(id)
    tx.objectStore('audio').delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error ?? new Error('Delete cancelled.'))
  }))
}
