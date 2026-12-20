import JSZip from 'jszip'
import { openReaderDatabase } from './database'
import { getReadingAudio, listAvailableReadings, upsertReadingBackup } from './library'
import { getAvailableReading, type ReadingRecord } from './reading-service'


function detectAudioType(data: Uint8Array): string {
  const ascii = (start: number, length: number) => String.fromCharCode(...data.subarray(start, start + length))
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WAVE') return 'audio/wav'
  if (ascii(0, 4) === 'OggS') return 'audio/ogg'
  if (ascii(4, 4) === 'ftyp') return 'audio/mp4'
  if (ascii(0, 4) === 'fLaC') return 'audio/flac'
  if (data[0] === 0x1a && data[1] === 0x45 && data[2] === 0xdf && data[3] === 0xa3) return 'audio/webm'
  return 'audio/mpeg'
}

export type ReaderArchive = { blob: Blob; name: string; title: string }
export async function buildArchive(id?: string): Promise<ReaderArchive> {
  const selected = id ? await getAvailableReading(id) : undefined
  if (id && !selected) throw new Error('Reading not found.')
  const readings = selected ? [selected] : await listAvailableReadings() as ReadingRecord[]
  const zip = new JSZip(), timings: Record<string, unknown> = {}, audioTypes: Record<string, string> = {}
  zip.file('readings.json', JSON.stringify(readings, null, 1))
  let audioCount = 0
  for (const reading of readings) {
    let audio
    try { audio = await getReadingAudio(reading.id) }
    catch (error) { if (reading.hasAudio) throw new Error(`Could not export audio for “${reading.title || reading.id}”: ${error instanceof Error ? error.message : String(error)}`); continue }
    if (!audio?.blob) { if (reading.hasAudio) throw new Error(`Audio for “${reading.title || reading.id}” is missing; the backup was not created.`); continue }
    zip.file(`audio/${reading.id}.mp3`, await audio.blob.arrayBuffer())
    if (audio.timings) timings[reading.id] = audio.timings
    if (audio.blob.type) audioTypes[reading.id] = audio.blob.type
    audioCount++
  }
  zip.file('manifest.json', JSON.stringify({ format: 'mini-speed-reader', version: 1, exportedAt: new Date().toISOString(), readings: readings.length, audio: audioCount, timings, audioTypes }, null, 1))
  const data = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
  const blob = new Blob([data as BlobPart], { type: 'application/zip' })
  const name = selected ? `${String(selected.title || 'reading').replace(/[^\w\- ]+/g, '').trim().slice(0, 40) || 'reading'}.zip` : 'speed-reader-library.zip'
  return { blob, name, title: selected?.title || 'Speed Reader library' }
}

export async function importArchive(data: Blob | ArrayBuffer | Uint8Array): Promise<{ ids: string[]; missing: boolean }> {
  const source = data instanceof Blob ? await data.arrayBuffer() : data
  const zip = await JSZip.loadAsync(source)
  const file = zip.file('readings.json')
  if (!file) throw new Error('The ZIP does not contain readings.json.')
  const readings: unknown = JSON.parse(await file.async('string'))
  if (!Array.isArray(readings) || !readings.length) throw new Error('The ZIP contains no readings.')
  const manifestFile = zip.file('manifest.json')
  const manifest: { timings?: Record<string, unknown>; audioTypes?: Record<string, string> } = manifestFile ? JSON.parse(await manifestFile.async('string')) : {}
  const records: { record: ReadingRecord; audio?: { id: string; blob: Blob; timings?: unknown } }[] = []
  let missing = false
  for (const original of readings) {
    if (!original || typeof original.id !== 'string' || typeof original.passage !== 'string' || !original.passage.trim()) throw new Error('The ZIP contains an invalid reading.')
    const oldId = original.id
    const audioFile = zip.file(`audio/${oldId}.mp3`)
    const data = audioFile ? await audioFile.async('uint8array') : null
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`
    const record: ReadingRecord = { ...original, id, title: typeof original.title === 'string' ? original.title : original.passage.replace(/\s+/g, ' ').slice(0, 48), hasAudio: Boolean(data) }
    const blob = data ? new Blob([data as BlobPart], { type: manifest.audioTypes?.[oldId] || detectAudioType(data) }) : null
    records.push({ record, audio: blob ? { id, blob, timings: manifest.timings?.[oldId] || null } : undefined })
    if (!blob || !/\*\*(.+?)\*\*/s.test(record.passage)) missing = true
  }
  const db = await openReaderDatabase()
  if (!db) throw new Error('Could not open the local reading library.')
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(['readings', 'audio'], 'readwrite')
      for (const item of records) {
        tx.objectStore('readings').put(item.record)
        if (item.audio) tx.objectStore('audio').put(item.audio)
      }
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error || new Error('Import cancelled.'))
    })
  } finally { db.close() }
  for (const { record } of records) { try { upsertReadingBackup(record) } catch { /* The database is authoritative if localStorage is full. */ } }
  return { ids: records.map(item => item.record.id), missing }
}
export function downloadArchive(archive: ReaderArchive): void {
  const url = URL.createObjectURL(archive.blob)
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = archive.name; anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
export async function shareArchive(archive: ReaderArchive): Promise<boolean> {
  const file = new File([archive.blob], archive.name, { type: 'application/zip' })
  if (navigator.canShare?.({ files: [file] }) && navigator.share) {
    await navigator.share({ files: [file], title: archive.title, text: `Mini · Speed Reader: ${archive.title}` })
    return true
  }
  downloadArchive(archive)
  return false
}
