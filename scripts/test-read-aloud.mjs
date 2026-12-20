import assert from 'node:assert/strict'
import { compare } from '../src/miniapps/speed-reader/read-aloud-model.js'
const words = [{ word: 'The', start: 0, end: .3 }, { word: 'dog', start: .3, end: .6 }, { word: 'runs', start: .7, end: 1 }]
const result = compare('The cat runs.', words, 0)
assert.equal(result.accuracy, 67)
assert.deepEqual(result.substitutions, [{ expected: 'cat', heard: 'dog' }])
assert.equal(result.attempted, 3)
assert.equal(compare('One two', [], 0), null)
console.log('Speed Reader: comparación de lectura en voz alta verificada.')
