import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { webcrypto } from 'node:crypto'

globalThis.crypto ??= webcrypto
const storage = new Map()
globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)), removeItem: key => storage.delete(key) }
globalThis.window = { localStorage: globalThis.localStorage }
async function load(file) {
  const bundle = await build({ entryPoints: [file], bundle: true, write: false, platform: 'node', format: 'esm' })
  return import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`)
}
const { usePomodoro, formatTime } = await load('src/miniapps/pomodoro/store.ts')
let timer = usePomodoro.getState()
assert.equal(formatTime(61001), '01:02')
timer.setDurations(1, 2)
timer.start(1000)
assert.equal(usePomodoro.getState().deadline, 61000)
usePomodoro.getState().pause(11000)
assert.equal(usePomodoro.getState().remainingMs, 50000)
usePomodoro.getState().start(20000)
usePomodoro.getState().tick(70000)
assert.equal(usePomodoro.getState().phase, 'break')
assert.equal(usePomodoro.getState().remainingMs, 120000)
assert.equal(usePomodoro.getState().completed, 1)
usePomodoro.getState().tick(90000)
assert.equal(usePomodoro.getState().completed, 1)
usePomodoro.getState().switchPhase('focus')
assert.equal(usePomodoro.getState().remainingMs, 60000)
usePomodoro.getState().setDurations(999, 0)
assert.equal(usePomodoro.getState().focusMinutes, 120)
assert.equal(usePomodoro.getState().breakMinutes, 1)
assert.ok(storage.has('fluentpath.pomodoro.v1'))

const { useTasks } = await load('src/miniapps/tasks/store.ts')
useTasks.getState().add('  Read a story  ')
const task = useTasks.getState().tasks[0]
assert.equal(task.text, 'Read a story')
useTasks.getState().toggle(task.id)
assert.equal(useTasks.getState().tasks[0].done, true)
useTasks.getState().rename(task.id, 'Listen to a story')
assert.equal(useTasks.getState().tasks[0].text, 'Listen to a story')
assert.ok(storage.has('fluentpath.tasks.v1'))
useTasks.getState().remove(task.id)
assert.equal(useTasks.getState().tasks.length, 0)

const { translateToEnglish } = await load('src/miniapps/translator/service.ts')
let requested
const originalFetch = globalThis.fetch
globalThis.fetch = async url => { requested = String(url); return { ok: true, json: async () => ({ responseStatus: 200, responseData: { translatedText: 'Good morning' } }) } }
assert.equal(await translateToEnglish('Buenos días'), 'Good morning')
assert.match(requested, /langpair=es%7Cen/)
await assert.rejects(() => translateToEnglish(' '), /Enter text/)
await assert.rejects(() => translateToEnglish('é'.repeat(251)), /500/)
globalThis.fetch = async () => ({ ok: false })
await assert.rejects(() => translateToEnglish('Hola'), /unavailable/)
globalThis.fetch = originalFetch
console.log('Practice tools: timer transitions, tasks, storage, and translation errors verified.')
