import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { webcrypto } from 'node:crypto'

globalThis.crypto ??= webcrypto
const storage = new Map()
globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)), removeItem: key => storage.delete(key) }
globalThis.window = { localStorage: globalThis.localStorage }
// A pre-upgrade timer must retain its running session and settings.
storage.set('fluentpath.pomodoro.v1', JSON.stringify({ state: { phase:'focus', focusMinutes:1, breakMinutes:2, remainingMs:60000, deadline:null, completed:3 }, version:0 }))
async function bundle(options) {
  const output = await build({ ...options, bundle: true, write: false, platform: 'node', format: 'esm' })
  return import(`data:text/javascript;base64,${Buffer.from(output.outputFiles[0].text).toString('base64')}`)
}
const { usePomodoro, formatTime, useTasks } = await bundle({ stdin: { contents: "export { usePomodoro, formatTime } from './src/miniapps/pomodoro/store.ts'; export { useTasks } from './src/miniapps/tasks/store.ts'", resolveDir: process.cwd() } })
assert.equal(usePomodoro.getState().completed, 3)
assert.equal(usePomodoro.getState().longBreakMinutes, 15)
assert.deepEqual(usePomodoro.getState().history, [])
assert.equal(formatTime(61001), '01:02')
useTasks.getState().add('  Read a story  ', 2)
const task = useTasks.getState().tasks[0]
assert.equal(task.text, 'Read a story')
assert.equal(task.estimatedSessions, 2)
usePomodoro.getState().selectTask(task.id)
usePomodoro.getState().setDurations(1, 2, 3, 4)
usePomodoro.getState().start(1000)
assert.equal(usePomodoro.getState().deadline, 61000)
assert.equal(usePomodoro.getState().sessionTaskId, task.id)
usePomodoro.getState().selectTask(null)
assert.equal(usePomodoro.getState().selectedTaskId, task.id)
usePomodoro.getState().pause(11000)
assert.equal(usePomodoro.getState().remainingMs, 50000)
usePomodoro.getState().start(20000)
usePomodoro.getState().tick(70000)
let timer = usePomodoro.getState()
assert.equal(timer.phase, 'longBreak')
assert.equal(timer.remainingMs, 180000)
assert.equal(timer.completed, 4)
assert.equal(timer.history.length, 1)
assert.equal(timer.history[0].taskId, task.id)
assert.equal(timer.history[0].taskTitle, 'Read a story')
assert.equal(timer.history[0].durationMinutes, 1)
timer.tick(90000)
assert.equal(usePomodoro.getState().history.length, 1)
usePomodoro.getState().start(100000)
usePomodoro.getState().tick(280000)
assert.equal(usePomodoro.getState().phase, 'focus')
usePomodoro.getState().start(300000)
usePomodoro.getState().reset()
assert.equal(usePomodoro.getState().history.length, 1, 'reset must not credit an unfinished session')
usePomodoro.getState().start(400000)
usePomodoro.getState().tick(460000)
assert.equal(usePomodoro.getState().phase, 'break')
assert.equal(usePomodoro.getState().history.length, 2)
assert.ok(storage.has('fluentpath.pomodoro.v1'))
useTasks.getState().toggle(task.id)
assert.equal(useTasks.getState().tasks[0].done, true)
useTasks.getState().rename(task.id, 'Listen to a story', 3)
assert.equal(useTasks.getState().tasks[0].estimatedSessions, 3)
assert.ok(storage.has('fluentpath.tasks.v1'))
useTasks.getState().remove(task.id)
assert.equal(useTasks.getState().tasks.length, 0)
assert.equal(usePomodoro.getState().history[0].taskTitle, 'Read a story', 'deleting a task must not delete session history')

let sounds = 0, notifications = 0
class FakeAudioContext {
  state = 'running'
  currentTime = 0
  destination = {}
  createOscillator() { return { frequency: {}, connect() {}, start() { sounds++ }, stop() {}, disconnect() {} } }
  createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {} } }
}
globalThis.AudioContext = FakeAudioContext
globalThis.window.AudioContext = FakeAudioContext
globalThis.document = { visibilityState: 'hidden' }
globalThis.Notification = class { static permission = 'granted'; constructor() { notifications++ } }
const { unlockTimerSound, notifyTimerCompletion } = await bundle({ entryPoints: ['src/miniapps/pomodoro/alerts.ts'] })
unlockTimerSound()
notifyTimerCompletion('Session complete', true, true)
assert.equal(sounds, 1)
assert.equal(notifications, 1)
notifyTimerCompletion('Session complete', false, false)
assert.equal(sounds, 1)
assert.equal(notifications, 1)

const { translateToEnglish } = await bundle({ entryPoints: ['src/miniapps/translator/service.ts'] })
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
console.log('Practice tools: linked sessions, long breaks, legacy timer, tasks, and translation verified.')
