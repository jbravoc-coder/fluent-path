import assert from 'node:assert/strict'
import { build } from 'esbuild'

const bundle = await build({ entryPoints: ['src/miniapps/sentence-practice/sentences.ts'], bundle: true, write: false, platform: 'node', format: 'esm' })
const { SENTENCES, matchesExample } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`)
assert.ok(SENTENCES.length >= 10)
for (const sentence of SENTENCES) {
  assert.ok(sentence.spanish.trim())
  assert.ok(sentence.examples.length > 0 && sentence.examples.every(example => example.trim()))
  assert.ok(matchesExample(sentence.examples[0], sentence.examples))
}
assert.equal(matchesExample('  TODAY i want to learn something new!  ', SENTENCES[0].examples), true)
assert.equal(matchesExample('I want to learn something new today', SENTENCES[0].examples), false)
assert.equal(matchesExample('', SENTENCES[0].examples), false)
assert.equal(matchesExample('I didn’t have time to study yesterday', SENTENCES[3].examples), true)
console.log('Sentence practice: prompts and example comparisons verified.')
