import assert from 'node:assert/strict'
import { build } from 'esbuild'
const bundle = await build({ entryPoints: ['src/miniapps/speed-reader/cloud.ts'], bundle: true, write: false, platform: 'node', format: 'esm' })
const { generateGroqAudio, transcribeGroq } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`)
let request
globalThis.fetch = async (url, options) => { request = { url, options }; return { ok: true, blob: async () => new Blob(['voice'], { type: 'audio/mpeg' }), json: async () => ({ segments: [{ text: 'hello world', start: 0, end: 2 }] }) } }
const signal = new AbortController().signal
assert.equal(await (await generateGroqAudio('**Hel**lo world!', 'key', signal)).text(), 'voice')
assert.equal(JSON.parse(request.options.body).input, 'Hello world!')
assert.equal(request.options.headers.Authorization, 'Bearer key')
assert.deepEqual(await transcribeGroq(new Blob(['recording'], { type: 'audio/webm' }), 'key', signal), [{ word: 'hello', start: 0, end: 1 }, { word: 'world', start: 1, end: 2 }])
assert.equal(request.options.body.get('model'), 'whisper-large-v3-turbo')
await assert.rejects(() => generateGroqAudio('hello', '', signal), /API key/)
console.log('Speed Reader: audio y transcripción Groq verificados con respuestas simuladas.')
