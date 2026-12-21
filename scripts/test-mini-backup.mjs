import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { indexedDB, IDBKeyRange } from 'fake-indexeddb'

globalThis.indexedDB = indexedDB
globalThis.IDBKeyRange = IDBKeyRange
const storage = new Map()
globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)), removeItem: key => storage.delete(key) }
globalThis.window = { localStorage: globalThis.localStorage }
globalThis.FileReader = class {
  readAsDataURL(blob) { blob.arrayBuffer().then(bytes => { this.result = `data:${blob.type};base64,${Buffer.from(bytes).toString('base64')}`; this.onload?.() }).catch(error => { this.error = error; this.onerror?.() }) }
}
const bundled = await build({ entryPoints: ['src/features/backup/backup.ts'], bundle: true, write: false, platform: 'node', format: 'esm' })
const { createBackup, parseBackup, restoreBackup } = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString('base64')}`)
const otherKey = 'mini.legacy-example'
localStorage.setItem(otherKey, 'existing data, not JSON')
localStorage.setItem('mini.auth', 'DO NOT EXPORT')
localStorage.setItem('mini.library', JSON.stringify({ state: { installed: ['speed-reader', 'other-tool'], startupApp: 'speed-reader', opens: { 'speed-reader': 2, 'other-tool': 5 } }, version: 1 }))
localStorage.setItem('englishLabReaderSettings', JSON.stringify({ defaultReadingId: 'r1', speed: '150' }))
localStorage.setItem('englishLabReadAloudPrefs', JSON.stringify({ engine: 'local', lang: 'English', custom: 'preserve' }))
localStorage.setItem('englishLabReadAloudHistory', JSON.stringify([{ title: 'Story', accuracy: 95 }]))
localStorage.setItem('fluentpath.services.v1', JSON.stringify({state:{dictionaryEnabled:false,translationEnabled:true},version:0}))
localStorage.setItem('fluentpath.tasks.v1', JSON.stringify({state:{tasks:[{id:'task-1',text:'Read a story',done:false,createdAt:'2025-01-01T00:00:00Z'}]},version:0}))
localStorage.setItem('fluentpath.pomodoro.v1', JSON.stringify({state:{phase:'focus',focusMinutes:25,breakMinutes:5,remainingMs:1500000,deadline:null,completed:0},version:0}))
let backup = await createBackup()
assert.equal(backup.format, 'mini-backup')
assert.equal(backup.cartera, null)
assert.equal(backup.reader, null)
assert.equal(backup.media, null)
assert.ok(!(otherKey in backup.local))
assert.ok(!('mini.auth' in backup.local))
assert.equal(JSON.parse(backup.local['fluentpath.services.v1']).state.dictionaryEnabled, false)
assert.deepEqual(JSON.parse(backup.local['mini.library']).state.installed, ['speed-reader'])
const expandedTimer = { phase:'longBreak', focusMinutes:25, breakMinutes:5, longBreakMinutes:15, longBreakInterval:4, remainingMs:900000, deadline:null, completed:4, selectedTaskId:'task-1', sessionStarted:false, sessionTaskId:null, sessionTaskTitle:null, history:[{id:'session-1',taskId:'task-1',taskTitle:'Read a story',completedAt:'2025-01-01T00:00:00Z',durationMinutes:25}], soundEnabled:true, notificationsEnabled:false }
const expandedTasks = { tasks:[{id:'task-1',text:'Read a story',done:false,createdAt:'2025-01-01T00:00:00Z',estimatedSessions:2}] }
const expandedBackup = parseBackup(JSON.stringify({ ...backup, local:{...backup.local, 'fluentpath.pomodoro.v1':JSON.stringify({state:expandedTimer,version:0}), 'fluentpath.tasks.v1':JSON.stringify({state:expandedTasks,version:0})} }))
assert.deepEqual(JSON.parse(expandedBackup.local['fluentpath.pomodoro.v1']).state.history, expandedTimer.history)
assert.equal(JSON.parse(expandedBackup.local['fluentpath.tasks.v1']).state.tasks[0].estimatedSessions, 2)
assert.throws(() => parseBackup(JSON.stringify({ ...backup, local:{'fluentpath.pomodoro.v1':JSON.stringify({state:{...expandedTimer,history:[{id:'bad'}]}})} })))

const open = indexedDB.open('EnglishLabSpeedReader', 2)
open.onupgradeneeded = () => { open.result.createObjectStore('readings', { keyPath: 'id' }); open.result.createObjectStore('audio', { keyPath: 'id' }) }
const db = await new Promise((resolve, reject) => { open.onsuccess = () => resolve(open.result); open.onerror = () => reject(open.error) })
await new Promise((resolve, reject) => {
  const tx = db.transaction(['readings', 'audio'], 'readwrite')
  tx.objectStore('readings').put({ id: 'r1', title: 'Reading', hasAudio: true, futureField: { kept: true } })
  tx.objectStore('audio').put({ id: 'r1', blob: new Blob(['audio'], { type: 'audio/wav' }), timings: [{ index: 0, start: 0, end: 1 }] })
  tx.oncomplete = resolve; tx.onerror = () => reject(tx.error)
})
db.close()
backup = await createBackup()
// Legacy combined backups may contain unrelated fields, including invalid data.
const legacy = { ...backup, cartera: '{not relevant', media: [{ any: 'data' }], local: { ...backup.local, [otherKey]: 'unrelated', 'mini.auth': 'secret' } }
const parsed = parseBackup(JSON.stringify(legacy))
assert.equal(parsed.cartera, null)
assert.equal(parsed.media, null)
assert.ok(!(otherKey in parsed.local))
assert.ok(!('mini.auth' in parsed.local))
assert.equal(parsed.reader.readings[0].futureField.kept, true)
assert.match(parsed.reader.audio[0].blob.__miniBlob, /^data:audio\/wav;base64,/)
assert.throws(() => parseBackup(JSON.stringify({ ...backup, local: { englishLabReaderSettings: '{broken' } })))
assert.throws(() => parseBackup(JSON.stringify({ ...backup, local: { 'fluentpath.services.v1': JSON.stringify({state:{dictionaryEnabled:'yes',translationEnabled:true}}) } })))
assert.throws(() => parseBackup(JSON.stringify({ ...backup, local: { 'fluentpath.services.v1': JSON.stringify({state:{dictionaryEnabled:true,translationEnabled:true,apiKey:'unexpected'}}) } })))
assert.throws(() => parseBackup(JSON.stringify({ ...backup, local: { 'fluentpath.tasks.v1': JSON.stringify({state:{tasks:'invalid'}}) } })))
assert.throws(() => parseBackup(JSON.stringify({ ...backup, local: { 'fluentpath.pomodoro.v1': JSON.stringify({state:{phase:'invalid'}}) } })))
assert.throws(() => parseBackup(JSON.stringify({ ...backup, reader: { audio: [{ id: 'r1', blob: { __miniBlob: 'broken' } }] } })))
await new Promise((resolve, reject) => { const request = indexedDB.deleteDatabase('EnglishLabSpeedReader'); request.onsuccess = resolve; request.onerror = () => reject(request.error) })
localStorage.setItem(otherKey, 'existing data, not JSON')
await restoreBackup(parsed)
assert.equal(localStorage.getItem(otherKey), 'existing data, not JSON')
const restoredLibrary = JSON.parse(localStorage.getItem('mini.library')).state
assert.deepEqual(restoredLibrary.installed, ['speed-reader', 'other-tool'])
assert.equal(restoredLibrary.opens['other-tool'], 5)
assert.equal(JSON.parse(localStorage.getItem('englishLabReaderSettings')).defaultReadingId, 'r1')
assert.equal(JSON.parse(localStorage.getItem('englishLabReaderSettings')).speed, '150')
assert.equal(JSON.parse(localStorage.getItem('englishLabReadAloudPrefs')).custom, 'preserve')
assert.equal(JSON.parse(localStorage.getItem('englishLabReadAloudHistory'))[0].title, 'Story')
assert.equal(JSON.parse(localStorage.getItem('fluentpath.tasks.v1')).state.tasks[0].text, 'Read a story')
assert.equal(JSON.parse(localStorage.getItem('fluentpath.services.v1')).state.dictionaryEnabled, false)
assert.equal(JSON.parse(localStorage.getItem('fluentpath.pomodoro.v1')).state.focusMinutes, 25)
const restored = indexedDB.open('EnglishLabSpeedReader', 2)
const db2 = await new Promise((resolve, reject) => { restored.onsuccess = () => resolve(restored.result); restored.onerror = () => reject(restored.error) })
const get = name => new Promise((resolve, reject) => { const request = db2.transaction(name).objectStore(name).get('r1'); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) })
const audio = await get('audio')
assert.equal(await audio.blob.text(), 'audio')
assert.deepEqual(audio.timings, [{ index: 0, start: 0, end: 1 }])
assert.deepEqual((await get('readings')).futureField, { kept: true })
db2.close()
console.log('Backups: current and mixed legacy formats preserve readings, audio, timings, and unrelated local data.')
