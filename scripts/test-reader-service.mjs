import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { indexedDB } from 'fake-indexeddb'
globalThis.indexedDB = indexedDB
const store = new Map()
globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)), removeItem: key => store.delete(key) }
const bundle = await build({ entryPoints: ['src/miniapps/speed-reader/reading-service.ts', 'src/miniapps/speed-reader/library.ts', 'src/miniapps/speed-reader/reader-model.ts'], bundle: true, write: false, platform: 'node', format: 'esm', outdir: 'unused' })
const load = name => import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles.find(file => file.path.endsWith('/' + name + '.js')).text).toString('base64')}`)
const service = await load('reading-service'), library = await load('library'), { DEFAULT_SETTINGS } = await load('reader-model')
const draft = { title: 'Story', passage: 'a **word**', cover: null, sourceInfo: null, settings: DEFAULT_SETTINGS, includeAudio: true, audioBlob: new Blob(['audio']), audioPassage: 'a word', audioMarks: [{ index: 0, start: 0, end: 1 }], audioDurationSeconds: 1 }
const first = await service.saveDraft(draft)
assert.equal(first.hasAudio, true)
assert.equal(await (await library.getReadingAudio(first.id)).blob.text(), 'audio')
const marks = [{ index: 0, start: 0, end: .5 }]
assert.equal(await service.persistMatchingTimings(first.id, 'a word', new Blob(['audio']), marks), true)
assert.deepEqual((await library.getReadingAudio(first.id)).timings, marks)
assert.equal(await service.persistMatchingTimings(first.id, 'different', new Blob(['audio']), marks), false)
assert.equal(await service.persistMatchingTimings(first.id, 'a word', new Blob(['other']), marks), false)
const duplicate = await service.saveDraft({ ...draft, audioBlob: null })
assert.equal(duplicate.title, 'Story (2)')
await library.saveReading({ ...first, extraLegacyField: 'retained' })
const edited = await service.saveDraft({ ...draft, id: first.id, passage: 'a word', audioBlob: null })
assert.equal(edited.extraLegacyField, 'retained')
assert.equal(await (await library.getReadingAudio(first.id)).blob.text(), 'audio')
await service.saveDraft({ ...draft, id: first.id, passage: 'changed', audioBlob: null })
assert.equal(await library.getReadingAudio(first.id), undefined)
await service.deleteAvailableReading(first.id)
assert.equal(await service.getAvailableReading(first.id), undefined)
// A failed database write must not overwrite the metadata backup of a reading
// whose existing audio still lives in IndexedDB.
library.upsertReadingBackup({ id: 'protected', title: 'Before', passage: 'Original text', hasAudio: true, updatedAt: 20 })
const beforeFailure = store.get('englishLabSpeedReaderReadings')
const realIndexedDB = globalThis.indexedDB
globalThis.indexedDB = { open() { throw new Error('database unavailable') } }
await assert.rejects(() => service.saveDraft({ ...draft, id: 'protected', title: 'Changed', passage: 'Different text', includeAudio: false, audioBlob: null }), /safely save/)
assert.equal(store.get('englishLabSpeedReaderReadings'), beforeFailure)
// Failed deletion of the metadata backup must not remove the stored audio.
globalThis.indexedDB = realIndexedDB
const protectedReading = await service.saveDraft({ ...draft, title: 'Audio remains' })
const normalSetItem = localStorage.setItem
localStorage.setItem = () => { throw new Error('storage unavailable') }
await assert.rejects(() => service.deleteAvailableReading(protectedReading.id), /storage unavailable/)
localStorage.setItem = normalSetItem
assert.equal(await (await library.getReadingAudio(protectedReading.id)).blob.text(), 'audio')
const beforeDeleteFailure = store.get('englishLabSpeedReaderReadings')
globalThis.indexedDB = { open() { throw new Error('database unavailable') } }
await assert.rejects(() => service.deleteAvailableReading(protectedReading.id), /database unavailable/)
assert.equal(store.get('englishLabSpeedReaderReadings'), beforeDeleteFailure)
globalThis.indexedDB = realIndexedDB
console.log('Speed Reader: guardado, edición y eliminación compatibles con la biblioteca original.')
