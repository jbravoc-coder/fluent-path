import assert from 'node:assert/strict'
import { build } from 'esbuild'

const bundle = await build({ entryPoints: ['src/miniapps/speed-reader/timings.ts'], bundle: true, write: false, platform: 'node', format: 'esm' })
const { validateWordTimings, activeWordAt } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`)
const first = { index: 0, start: 0, end: 0.5, original: 'hello' }
const second = { index: 2, start: 0.7, end: 1 }
const timings = validateWordTimings([first, { index: 1, start: 0.4, end: 0.6 }, second, { index: 3, start: 1, end: 1.2 }], 1, 3)
assert.deepEqual(timings, [first, second])
assert.equal(activeWordAt(timings, 0), 0)
assert.equal(activeWordAt(timings, 0.5), -1)
assert.equal(activeWordAt(timings, 0.7), 2)
assert.equal(activeWordAt(timings, 1), -1)
assert.deepEqual(validateWordTimings(null, 1, 3), [])
console.log('Speed Reader: validación y búsqueda de marcas de audio verificadas.')
