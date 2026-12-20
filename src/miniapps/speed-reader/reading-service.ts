import { BACKUP_KEY, getReading, getReadingAudio, listAvailableReadings, readReadingBackup, removeReading, requestPersistentStorage, saveReading, upsertReadingBackup, writeReadingBackup, type Reading, type ReadingUpdate } from './library'
import { plainPassage, sameSpokenText, type ReaderSettings } from './reader-model'
import { openReaderDatabase } from './database'

export type SourceInfo = { name?: string; url?: string; license?: string; credit?: string; audio?: string | null; originalText?: string; [key: string]: unknown }
export type ReadingRecord = Reading & { title: string; passage: string; settings?: ReaderSettings; cover?: string | null; sourceInfo?: SourceInfo | null; hasAudio?: boolean; audioDurationSeconds?: number }
export type ReadingDraft = { id?: string; title: string; passage: string; cover: string | null; sourceInfo: SourceInfo | null; settings: ReaderSettings; includeAudio: boolean; audioBlob?: Blob | null; audioMarks?: unknown; audioDurationSeconds?: number; audioPassage?: string }

export async function getAvailableReading(id: string): Promise<ReadingRecord | undefined> {
  const fromDb = await getReading(id).catch(() => undefined)
  const backup = readReadingBackup().find(item => item.id === id)
  const result = !fromDb || (backup && (backup.updatedAt ?? 0) > (fromDb.updatedAt ?? 0)) ? backup : fromDb
  return result as ReadingRecord | undefined
}

export async function saveDraft(draft: ReadingDraft): Promise<ReadingRecord> {
  if (!draft.passage.trim()) throw new Error('Paste or type a text before saving.')
  const all = await listAvailableReadings() as ReadingRecord[]
  const existing = draft.id ? await getAvailableReading(draft.id) : undefined
  let title = draft.title.trim() || plainPassage(draft.passage).replace(/\s+/g, ' ').slice(0, 48)
  const base = title
  for (let n = 2; all.some(item => item.id !== draft.id && typeof item.title === 'string' && item.title.toLocaleLowerCase() === title.toLocaleLowerCase()); n++) title = `${base} (${n})`
  const samePassage = !!existing && sameSpokenText(existing.passage || '', draft.passage)
  const audio = draft.includeAudio && draft.audioBlob && sameSpokenText(draft.passage, draft.audioPassage || '') ? draft.audioBlob : null
  const sourceInfo = draft.sourceInfo ? { ...draft.sourceInfo, audio: draft.includeAudio && plainPassage(draft.passage).trim() === draft.sourceInfo.originalText?.trim() ? draft.sourceInfo.audio : null } : null
  const update: ReadingUpdate = {
    ...existing, id: existing?.id || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    title, passage: draft.passage, settings: draft.settings, cover: draft.cover, sourceInfo,
    audioBlob: audio || undefined, audioMarks: audio ? draft.audioMarks : undefined,
    audioDurationSeconds: audio ? draft.audioDurationSeconds || 0 : samePassage ? existing?.audioDurationSeconds || 0 : 0,
    hasAudio: Boolean(audio || (draft.includeAudio && samePassage && existing?.hasAudio)),
    clearAudio: !audio && (!samePassage || !draft.includeAudio), updatedAt: Date.now(),
  }
  let stored = false
  try {
    await requestPersistentStorage()
    await saveReading(update)
    stored = (await getReading(update.id))?.passage === draft.passage
  } catch { /* A text-only copy can still be saved in localStorage. */ }
  if (!stored && (audio || existing?.hasAudio)) throw new Error('Could not safely save this reading and its audio on this device. Your changes are still in the editor.')
  try { upsertReadingBackup({ ...update, hasAudio: stored && update.hasAudio }) }
  catch (error) { if (!stored) throw error }
  const { audioBlob: _audio, audioMarks: _marks, clearAudio: _clear, ...record } = update
  return record as ReadingRecord
}

export async function deleteAvailableReading(id: string): Promise<void> {
  // Write the metadata first: a localStorage failure must leave the audio intact.
  const previous = localStorage.getItem(BACKUP_KEY)
  const oldRecords = readReadingBackup()
  const remaining = oldRecords.filter(item => item.id !== id)
  writeReadingBackup(remaining)
  const written = localStorage.getItem(BACKUP_KEY)
  try { await removeReading(id) }
  catch (error) {
    // Avoid overwriting an unrelated update from another tab during rollback.
    if (localStorage.getItem(BACKUP_KEY) === written) {
      if (previous === null) localStorage.removeItem(BACKUP_KEY)
      else localStorage.setItem(BACKUP_KEY, previous)
    } else {
      const current = readReadingBackup()
      const removed = oldRecords.find(item => item.id === id)
      if (removed && !current.some(item => item.id === id)) writeReadingBackup([...current, removed])
    }
    throw error
  }
}

/** Recover bundled timing only when both the original text and audio bytes match. */
export async function bundledTimings(record: ReadingRecord, blob: Blob): Promise<unknown> {
  const info = record.sourceInfo
  if (!info?.url || !info.originalText || !sameSpokenText(record.passage, info.originalText) || !crypto.subtle) return []
  try {
    const url = new URL(info.url)
    const source = url.hostname === 'storybookscanada.globalstorybooks.net' ? 'storybooks' : url.hostname === 'learningenglish.voanews.com' ? 'voa' : null
    if (!source) return []
    const response = await fetch(`/miniapps/speed-reader/data/${source}.json`)
    if (!response.ok) return []
    const catalog: { source: string; text: string; timings?: unknown[]; audio?: string }[] = await response.json()
    const original = catalog.find(item => item.source === info.url && sameSpokenText(item.text, info.originalText!))
    if (!original?.timings?.length || !original.audio?.startsWith(`/miniapps/speed-reader/media/${source}/`)) return []
    const media = await fetch(original.audio)
    if (!media.ok) return []
    const sourceBlob = await media.blob()
    if (sourceBlob.size !== blob.size) return []
    const [first, second] = await Promise.all([blob.arrayBuffer(), sourceBlob.arrayBuffer()])
    const [left, right] = await Promise.all([crypto.subtle.digest('SHA-256', first), crypto.subtle.digest('SHA-256', second)])
    return new Uint8Array(left).every((byte, index) => byte === new Uint8Array(right)[index]) ? original.timings : []
  } catch { return [] }
}

/** Avoid attaching timings to an audio file or reading that changed during alignment. */
export async function persistMatchingTimings(id: string, passage: string, blob: Blob, timings: unknown[]): Promise<boolean> {
  if (!timings.length || !crypto.subtle) return false
  const [reading, audio] = await Promise.all([getReading(id), getReadingAudio(id)])
  if (!reading || typeof reading.passage !== 'string' || !sameSpokenText(reading.passage, passage) || !audio?.blob || audio.blob.size !== blob.size) return false
  const [one, two] = await Promise.all([audio.blob.arrayBuffer(), blob.arrayBuffer()])
  const [left, right] = await Promise.all([crypto.subtle.digest('SHA-256', one), crypto.subtle.digest('SHA-256', two)])
  const other = new Uint8Array(right)
  if (!new Uint8Array(left).every((byte, index) => byte === other[index])) return false
  const db = await openReaderDatabase()
  if (!db) return false
  try {
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(['audio', 'readings'], 'readwrite')
      const store = tx.objectStore('audio'), audioRequest = store.get(id), readingRequest = tx.objectStore('readings').get(id)
      let stored: typeof audio | undefined, latest: typeof reading | undefined, wrote = false
      const update = () => {
        if (stored && latest && latest.updatedAt === reading.updatedAt && stored.blob?.size === blob.size) { store.put({ ...stored, timings }); wrote = true }
      }
      audioRequest.onsuccess = () => { stored = audioRequest.result; update() }
      readingRequest.onsuccess = () => { latest = readingRequest.result; update() }
      tx.oncomplete = () => resolve(wrote)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error || new Error('Timing save cancelled.'))
    })
  } finally { db.close() }
}
