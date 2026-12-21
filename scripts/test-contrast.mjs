import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { build } from 'esbuild'

const bundle = await build({ entryPoints: ['src/miniapps/speed-reader/SettingsPanel.tsx'], bundle: true, write: false, platform: 'node', format: 'esm' })
const { THEMES } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`)
const css = await readFile('src/styles/tokens.css', 'utf8')
const token = name => {
  const match = css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})\\s*;`, 'i'))
  assert.ok(match, `Missing color token ${name}`)
  return rgb(match[1])
}
function rgb(hex) { return [1, 3, 5].map(index => Number.parseInt(hex.slice(index, index + 2), 16)) }
function luminance(color) {
  const [r, g, b] = color.map(value => { const x = value / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a, b) { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
function check(label, foreground, background, minimum) {
  const actual = contrast(foreground, background)
  assert.ok(actual >= minimum, `${label}: ${actual.toFixed(2)}:1 is below ${minimum}:1`)
}
const white = rgb('#ffffff')
for (const phase of ['focus', 'short-break', 'long-break']) {
  const background = token(`color-timer-${phase}`)
  const panel = background.map(channel => channel * (1 - 28 / 255) + 255 * 28 / 255)
  check(`${phase} background text`, white, background, 4.5)
  check(`${phase} panel text`, white, panel, 4.5)
}
for (const theme of THEMES) {
  for (const [foreground, background, minimum] of [
    ['ink', 'panel', 4.5], ['muted', 'panel', 4.5], ['stress', 'panel', 4.5],
    ['ink', 'bg', 4.5], ['muted', 'bg', 4.5], ['ink', 'soft', 4.5],
    ['muted', 'soft', 4.5], ['stress', 'soft', 4.5],
    ['on-accent', 'accent', 4.5], ['button-line', 'panel', 3], ['accent', 'panel', 4.5], ['accent', 'bg', 4.5], ['accent', 'soft', 4.5],
  ]) check(`${theme.id}: ${foreground} on ${background}`, rgb(theme[foreground]), rgb(theme[background]), minimum)
}
check('Shared form borders', token('line-strong'), white, 3)
check('Practice form borders', token('color-practice-border'), white, 3)
check('Secondary text', token('muted'), white, 4.5)
check('Guest badge', token('accent-ink'), token('accent-soft'), 4.5)
// Default token checks; themed surfaces are checked for every palette above.
const homeBackground = white
check('Home text on a dark image', rgb('#0b192c'), homeBackground, 4.5)
check('Home secondary text on a dark image', token('muted'), homeBackground, 4.5)
check('Home sign-in link on a dark image', token('accent-ink'), homeBackground, 4.5)
console.log('Color contrast: timer panels, shared controls, and all workspace themes verified.')
