import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { indexedDB, IDBKeyRange } from 'fake-indexeddb'
globalThis.indexedDB = indexedDB
globalThis.IDBKeyRange = IDBKeyRange
const storage = new Map()
globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)), removeItem: key => storage.delete(key) }
globalThis.window = { localStorage: globalThis.localStorage }
const output = await build({ stdin: { contents: "export {useServices,useServiceKeys,providerFamily} from './src/features/services/store.ts'; export {translateToEnglish} from './src/miniapps/translator/service.ts'; export {createBackup,restoreBackup} from './src/features/backup/backup.ts'", resolveDir: process.cwd() }, bundle: true, write: false, platform: 'node', format: 'esm' })
const { useServices, useServiceKeys, providerFamily, translateToEnglish, createBackup, restoreBackup } = await import(`data:text/javascript;base64,${Buffer.from(output.outputFiles[0].text).toString('base64')}`)
assert.equal(useServices.getState().dictionaryEnabled, true)
assert.equal(useServices.getState().translationEnabled, true)
useServices.getState().setDictionaryEnabled(false)
useServices.getState().setTranslationEnabled(false)
assert.deepEqual(JSON.parse(storage.get('fluentpath.services.v1')).state, { dictionaryEnabled: false, translationEnabled: false })
let requests = 0
globalThis.fetch = async () => { requests++; return { ok: true, json: async () => ({ responseStatus: 200, responseData: { translatedText: 'Hello' } }) } }
await assert.rejects(() => translateToEnglish('hola'), /disabled/i)
assert.equal(requests, 0, 'disabled translation must not send a request')
useServices.getState().setTranslationEnabled(true)
assert.equal(await translateToEnglish('hola'), 'Hello')
assert.equal(requests, 1)
useServiceKeys.getState().setKey('groq', 'fake-groq-key')
useServiceKeys.getState().setKey('deepseek', 'fake-deepseek-key')
assert.equal(providerFamily('deepseek-v4-pro'), 'deepseek')
assert.equal(useServiceKeys.getState().keys.groq, 'fake-groq-key')
assert.equal(useServiceKeys.getState().keys.deepseek, 'fake-deepseek-key')
assert.ok(![...storage.values()].some(value => value.includes('fake-')), 'session keys must never be stored')
const backup = await createBackup()
assert.ok(!JSON.stringify(backup).includes('fake-'), 'session keys must never be exported')
assert.equal(JSON.parse(backup.local['fluentpath.services.v1']).state.dictionaryEnabled, false)
useServices.getState().setDictionaryEnabled(true)
await restoreBackup(backup)
assert.equal(useServices.getState().dictionaryEnabled, false, 'restore must refresh active service preferences')
assert.equal(useServices.getState().translationEnabled, true)
useServiceKeys.getState().clearKeys()
assert.deepEqual(useServiceKeys.getState().keys, { groq: '', deepseek: '' })
console.log('Services: preferences, request blocking, and session-only keys verified.')
