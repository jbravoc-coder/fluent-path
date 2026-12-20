import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { indexedDB } from 'fake-indexeddb'

globalThis.indexedDB = indexedDB
const storage = new Map()
globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)) }
const bundle = await build({ entryPoints: ['src/miniapps/speed-reader/database.ts'], bundle: true, write: false, platform: 'node', format: 'esm' })
const { openReaderDatabase } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`)
assert.equal(await openReaderDatabase(false), null)

// An older library stored its audio on each reading. Opening the current
// database must move the blob without losing metadata or the reading itself.
const old = indexedDB.open('EnglishLabSpeedReader', 1)
old.onupgradeneeded = () => old.result.createObjectStore('readings', { keyPath: 'id' })
const oldDb = await new Promise((resolve, reject) => { old.onsuccess = () => resolve(old.result); old.onerror = () => reject(old.error) })
await new Promise((resolve, reject) => {
  const tx = oldDb.transaction('readings', 'readwrite')
  tx.objectStore('readings').put({ id: 'legacy', title: 'Saved reading', audioBlob: new Blob(['original audio'], { type: 'audio/wav' }) })
  tx.oncomplete = resolve
  tx.onerror = () => reject(tx.error)
})
oldDb.close()
const db = await openReaderDatabase(false)
const get = (store) => new Promise((resolve, reject) => {
  const request = db.transaction(store).objectStore(store).get('legacy')
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})
const reading = await get('readings')
const audio = await get('audio')
assert.equal(reading.title, 'Saved reading')
assert.equal(reading.hasAudio, true)
assert.equal(reading.audioBlob, undefined)
assert.equal(await audio.blob.text(), 'original audio')
db.close()
const libraryBundle = await build({ entryPoints: ['src/miniapps/speed-reader/library.ts'], bundle: true, write: false, platform: 'node', format: 'esm' })
const library = await import(`data:text/javascript;base64,${Buffer.from(libraryBundle.outputFiles[0].text).toString('base64')}`)
assert.equal((await library.getReading('legacy')).title, 'Saved reading')
assert.equal(await (await library.getReadingAudio('legacy')).blob.text(), 'original audio')
await library.saveReading({ id: 'new', title: 'New reading', updatedAt: 10, customField: 'preserved', audioBlob: new Blob(['new audio']), audioMarks: [{ start: 0, end: 1 }] })
assert.equal((await library.listReadings())[0].id, 'new')
assert.equal((await library.getReading('new')).customField, 'preserved')
library.upsertReadingBackup({ id: 'new', title: 'Newer backup', updatedAt: 20, audioBlob: new Blob(['not stored in localStorage']) })
assert.equal((await library.listAvailableReadings())[0].title, 'Newer backup')
assert.equal(library.readReadingBackup()[0].audioBlob, undefined)
library.upsertReadingBackup({ id: 'new', title: 'Older backup', updatedAt: 1 })
assert.equal((await library.listAvailableReadings())[0].title, 'New reading')
assert.deepEqual((await library.getReadingAudio('new')).timings, [{ start: 0, end: 1 }])
await library.saveReading({ id: 'new', title: 'Edited' })
assert.equal(await (await library.getReadingAudio('new')).blob.text(), 'new audio')
await library.removeReading('new')
assert.equal(await library.getReading('new'), undefined)
assert.equal(await library.getReadingAudio('new'), undefined)
console.log('Speed Reader: biblioteca anterior y audio migrados sin pérdida.')
