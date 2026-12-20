import assert from 'node:assert/strict'
import { build } from 'esbuild'

const bundle = await build({ entryPoints: ['src/data/catalog.ts'], bundle: true, write: false, platform: 'node', format: 'esm' })
const { catalog, installedApps } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`)

const savedIds = ['legacy-tool', 'speed-reader', 'dictation']
assert.deepEqual(installedApps(savedIds).map(app => app.id), ['speed-reader', 'dictation'])
assert.deepEqual(savedIds, ['legacy-tool', 'speed-reader', 'dictation'], 'resolving visible apps must not alter saved data')
assert.deepEqual(installedApps(['legacy-tool']), [])
assert.deepEqual(catalog.map(app => app.id), ['speed-reader', 'dictation', 'pomodoro', 'tasks', 'translator'])
console.log('Catalog: legacy app IDs do not affect visible English-learning apps.')
