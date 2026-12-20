import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { indexedDB } from 'fake-indexeddb'
import JSZip from 'jszip'
globalThis.indexedDB = indexedDB
const memory = new Map()
globalThis.localStorage = { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, String(value)) }
const bundle = await build({ entryPoints: ['src/miniapps/speed-reader/transfer.ts', 'src/miniapps/speed-reader/library.ts'], bundle: true, write: false, platform: 'node', format: 'esm', outdir: 'unused' })
const load = name => import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles.find(file => file.path.endsWith('/' + name + '.js')).text).toString('base64')}`)
const transfer = await load('transfer'), library = await load('library')
const oldZip = new JSZip()
oldZip.file('readings.json', JSON.stringify([{ id: 'old', title: 'Legacy', passage: '**Hel**lo there', updatedAt: 1, legacy: true }]))
const wav = Uint8Array.from([82,73,70,70,0,0,0,0,87,65,86,69])
oldZip.file('audio/old.mp3', wav)
oldZip.file('manifest.json', JSON.stringify({ format: 'mini-speed-reader', version: 1, timings: { old: [{ index: 0, start: 0, end: 1 }] } }))
const imported = await transfer.importArchive(await oldZip.generateAsync({ type: 'uint8array' }))
assert.equal(imported.missing, false)
assert.notEqual(imported.ids[0], 'old')
const reading = await library.getReading(imported.ids[0]), audio = await library.getReadingAudio(imported.ids[0])
assert.equal(reading.legacy, true)
assert.deepEqual(audio.timings, [{ index: 0, start: 0, end: 1 }])
assert.deepEqual([...new Uint8Array(await audio.blob.arrayBuffer())], [...wav])
assert.equal(audio.blob.type, 'audio/wav')
const exported = await transfer.buildArchive(imported.ids[0])
const zip = await JSZip.loadAsync(await exported.blob.arrayBuffer())
assert.equal(JSON.parse(await zip.file('readings.json').async('string'))[0].title, 'Legacy')
assert.deepEqual([...await zip.file(`audio/${imported.ids[0]}.mp3`).async('uint8array')], [...wav])
const invalid = new JSZip(); invalid.file('readings.json', JSON.stringify([{ id: 'ok', title: 'Ok', passage: 'Valid' }, { id: 'bad' }]))
const invalidBytes = await invalid.generateAsync({ type: 'uint8array' })
await assert.rejects(() => transfer.importArchive(invalidBytes), /invalid reading/)
assert.equal((await library.listReadings()).length, 1)
// A backup must not silently omit audio when a stored record says it exists.
await library.saveReading({ id: 'missing-audio', title: 'Missing', passage: 'Text', hasAudio: true })
await assert.rejects(() => transfer.buildArchive('missing-audio'), /Audio.*missing/)
console.log('Speed Reader: ZIP anterior, audio, marcas e importación atómica verificados.')
