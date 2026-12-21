import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'

const bundle = await build({ entryPoints: ['src/miniapps/speed-reader/timings.ts'], bundle: true, write: false, platform: 'node', format: 'esm' })
const { validateWordTimings, activeWordAt, wordAtOrBefore, followScrollTop } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`)
const first = { index: 0, start: 0, end: 0.5, original: 'hello' }
const second = { index: 2, start: 0.7, end: 1 }
const timings = validateWordTimings([first, { index: 1, start: 0.4, end: 0.6 }, second, { index: 3, start: 1, end: 1.2 }], 1, 3)
assert.deepEqual(timings, [first, second])
assert.equal(activeWordAt(timings, 0), 0)
assert.equal(activeWordAt(timings, 0.5), -1)
assert.equal(activeWordAt(timings, 0.7), 2)
assert.equal(activeWordAt(timings, 1), -1)
assert.equal(wordAtOrBefore(timings, -0.1), -1)
assert.equal(wordAtOrBefore(timings, 0.5), 0)
assert.equal(wordAtOrBefore(timings, 0.7), 2)
assert.equal(wordAtOrBefore(timings, 1), 2)
assert.equal(followScrollTop(0, 500, 100, 130), null)
assert.equal(followScrollTop(200, 500, 180, 210), null)
assert.equal(followScrollTop(200, 500, 390, 420), 320)
assert.equal(followScrollTop(200, 500, 20, 50), 70)
assert.equal(followScrollTop(0, 0, 0, 0), null)
assert.deepEqual(validateWordTimings(null, 1, 3), [])
const reading = JSON.parse(await readFile('src/miniapps/speed-reader/default-reading.json', 'utf8'))
const wordCount = reading.passage.trim().split(/\s+/).length
const defaultTimings = validateWordTimings(reading.timings, reading.duration, wordCount)
assert.equal(wordCount, 200)
assert.equal(defaultTimings.length, wordCount)
assert.deepEqual(defaultTimings.map(mark => mark.index), Array.from({ length: wordCount }, (_, index) => index))
const audio = await readFile('public/miniapps/speed-reader/media/default/continuous-learning.wav')
assert.equal(audio.subarray(0, 4).toString(), 'RIFF')
assert.equal(audio.subarray(8, 12).toString(), 'WAVE')
console.log('Audio timing validation and lookup verified.')
