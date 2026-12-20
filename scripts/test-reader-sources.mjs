import assert from 'node:assert/strict'
import { build } from 'esbuild'
const bundle = await build({ entryPoints: ['src/miniapps/speed-reader/sources.ts'], bundle: true, write: false, platform: 'node', format: 'esm' })
const { findReading, sourceInfo } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`)
const data = [
  { id: 'a', groupId: 'one', title: 'First', text: 'First text', words: 100, source: 'https://storybookscanada.globalstorybooks.net/stories/en/0001/', license: 'https://creativecommons.org/licenses/by/4.0/', credits: { writer: 'Example' }, audio: '/miniapps/speed-reader/media/storybooks/0001.mp3', timings: [{ index: 0, start: 0, end: 1 }] },
  { id: 'b', groupId: 'two', title: 'Second', text: 'Second text', words: 100, source: 'https://storybookscanada.globalstorybooks.net/stories/en/0002/', credits: {} },
  { id: 'long', groupId: 'long', title: 'Long', text: 'Long text', words: 500, source: 'https://example.com/' },
]
let calls = 0
globalThis.fetch = async url => {
  calls++
  if (String(url).includes('storybooks.json')) return { ok: true, json: async () => data }
  if (String(url).includes('simple.wikipedia.org')) return { ok: true, json: async () => ({ query: { pages: { x: { title: 'Wikipedia', extract: 'one two three' } } } }) }
  return { ok: true, json: async () => ({ title: 'Classic', text: 'classic text', words: 2 }) }
}
assert.match(await sourceInfo('storybooks', 1), /2 readings and excerpts · 2 different topics/)
const first = await findReading('storybooks', 1), second = await findReading('storybooks', 1)
assert.notEqual(first.title, second.title)
assert.ok([first, second].some(item => item.audio && item.sourceInfo.credit === 'writer: Example'))
assert.equal(calls, 1)
assert.equal((await findReading('wiki', 1)).passage, 'one two three')
assert.equal((await findReading('gutenberg', 1)).title, 'Classic')
globalThis.fetch = async url => String(url).includes('classics.json')
  ? { ok: true, json: async () => [{ id: 11, title: 'Alice', author: 'Lewis Carroll', url: 'https://www.gutenberg.org/ebooks/11', paragraphs: ['A classic passage for reading.'] }] }
  : { ok: false }
const fallback = await findReading('gutenberg', 1)
assert.equal(fallback.title, 'Alice')
assert.equal(fallback.sourceInfo.credit, 'Lewis Carroll')
assert.equal(fallback.passage, 'A classic passage for reading.')
console.log('Speed Reader: selección, respaldo local y metadatos de fuentes verificados.')
