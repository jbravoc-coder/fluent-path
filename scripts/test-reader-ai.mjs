import assert from 'node:assert/strict'
import { build } from 'esbuild'
const bundle = await build({ entryPoints: ['src/miniapps/speed-reader/ai.ts'], bundle: true, write: false, platform: 'node', format: 'esm' })
const ai = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`)
const signal = new AbortController().signal
let request
const answer = content => ({ ok: true, json: async () => ({ choices: [{ message: { content } }] }) })
globalThis.fetch = async (url, options) => { request = { url, options }; return answer(JSON.stringify({ marked_text: 'de**vel**opment is important.' })) }
const marked = await ai.markStress('development is important.', 'groq', 'test-key', signal, () => {})
assert.equal(marked.passage, 'de**vel**opment is important.')
assert.match(request.url, /api\.groq\.com/)
assert.equal(request.options.headers.Authorization, 'Bearer test-key')
globalThis.fetch = async () => answer('{"title":"A title","text":"First paragraph.\\n\\nSecond paragraph."}')
const generated = await ai.generateReading('topic', 1, 'B1', 'deepseek', 'test-key', signal)
assert.equal(generated.title, 'A title')
assert.equal(generated.passage, 'First paragraph.\n\nSecond paragraph.')
await assert.rejects(() => ai.markStress('text', 'groq', '', signal, () => {}), /API key/)
console.log('Speed Reader: proveedor de IA, marcas y generación verificadas con respuestas simuladas.')
