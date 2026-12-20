import type { CSSProperties } from 'react'
import type { ReaderSettings } from './reader-model'

export const THEMES = [
  { id: 'paper', name: 'Paper', dark: false, bg: '#f5f1e9', panel: '#fffdf8', ink: '#252b26', muted: '#545f57', line: '#d9d9cb', 'button-line': '#899386', accent: '#284b3c', 'on-accent': '#fffdf8', stress: '#97412d', soft: '#eaece2' },
  { id: 'sepia', name: 'Sepia', dark: false, bg: '#f1e7d0', panel: '#faf3e3', ink: '#3b2f22', muted: '#6b5a45', line: '#ddcfb2', 'button-line': '#998568', accent: '#7a4b1e', 'on-accent': '#faf3e3', stress: '#a53028', soft: '#e9dcc0' },
  { id: 'snow', name: 'Snow', dark: false, bg: '#eef2f6', panel: '#ffffff', ink: '#1d2329', muted: '#55606b', line: '#dbe1e7', 'button-line': '#8a96a3', accent: '#1f5fbf', 'on-accent': '#ffffff', stress: '#b63708', soft: '#e6ecf2' },
  { id: 'lavender', name: 'Lavender', dark: false, bg: '#f1edf7', panel: '#fcfbfe', ink: '#2b2540', muted: '#5d5675', line: '#ddd6ea', 'button-line': '#8f86a8', accent: '#5a3f9e', 'on-accent': '#ffffff', stress: '#b4235a', soft: '#e7e0f2' },
  { id: 'forest', name: 'Forest', dark: true, bg: '#181d19', panel: '#212822', ink: '#f2eee4', muted: '#bac3b9', line: '#414b43', 'button-line': '#788579', accent: '#c6ddcc', 'on-accent': '#192d22', stress: '#ffa389', soft: '#313c33' },
  { id: 'ocean', name: 'Ocean', dark: true, bg: '#0f1a24', panel: '#172533', ink: '#e6eef5', muted: '#a9bccb', line: '#2c3e50', 'button-line': '#5f7a91', accent: '#8cc8ff', 'on-accent': '#0f1a24', stress: '#ffb86b', soft: '#22364a' },
  { id: 'midnight', name: 'Midnight', dark: true, bg: '#000000', panel: '#0e0e0e', ink: '#ececec', muted: '#a3a3a3', line: '#2a2a2a', 'button-line': '#626262', accent: '#e8e8e8', 'on-accent': '#000000', stress: '#ff8a65', soft: '#1c1c1c' },
  { id: 'contrast', name: 'High contrast', dark: false, bg: '#ffffff', panel: '#ffffff', ink: '#000000', muted: '#2b2b2b', line: '#000000', 'button-line': '#000000', accent: '#000000', 'on-accent': '#ffffff', stress: '#c00000', soft: '#ececec' },
]
const FONTS: Record<string, string> = { serif: 'Charter, "Bitstream Charter", Georgia, serif', sans: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', rounded: 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", system-ui, sans-serif', classic: '"Iowan Old Style", "Palatino Linotype", Palatino, serif', mono: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace' }
export function themeStyle(settings: ReaderSettings): CSSProperties {
  const theme = THEMES.find(item => item.id === settings.theme) || THEMES[0]
  const colors = Object.fromEntries(Object.entries(theme).filter(([key]) => !['id', 'name', 'dark'].includes(key)).map(([key, value]) => [`--${key}`, value]))
  return { ...colors, '--reading-face': FONTS[settings.readingFont] || FONTS.serif, colorScheme: theme.dark ? 'dark' : 'light' } as CSSProperties
}
export function SettingsPanel({ settings, onChange, audioDuration, wordCount }: { settings: ReaderSettings; onChange: (settings: ReaderSettings) => void; audioDuration: number; wordCount: number }) {
  const matchesAudio = settings.group === 'scroll' && settings.matchAudioLength && audioDuration > 0
  const update = (key: keyof ReaderSettings, value: string) => onChange({ ...settings, [key]: value })
  return <section className="sr-settings" aria-label="Display settings">
    <label>Reading speed <input type="range" min="60" max="600" step="10" disabled={matchesAudio} value={settings.speed} onChange={event => update('speed', event.target.value)} /><output>{matchesAudio ? `${Math.round(wordCount * 60 / audioDuration)} WPM · audio` : `${settings.speed} WPM`}</output></label>
    <label>Reading mode <select value={settings.group} onChange={event => update('group', event.target.value)}><option value="scroll">Scrolling passage</option><option value="1">One word</option>{[2,3,4,5].map(value => <option key={value} value={value}>Groups of {value}</option>)}</select></label>
    <label>Text size <input type="range" min="28" max="88" step="2" value={settings.font} onChange={event => update('font', event.target.value)} /><output>{settings.font} px</output></label>
    <label hidden={settings.group === 'scroll'}>Punctuation pauses <select value={settings.pause} onChange={event => update('pause', event.target.value)}><option value="0">Off</option><option value="0.5">Gentle</option><option value="1">Long</option></select></label>
    <fieldset><legend>Theme</legend><div className="sr-themes">{THEMES.map(theme => <button key={theme.id} type="button" aria-pressed={settings.theme === theme.id} onClick={() => onChange({ ...settings, theme: theme.id, dark: theme.dark })}><span style={{ color: theme.ink, background: theme.panel, borderColor: theme.line }}><i style={{ color: theme.stress }}>A</i>a</span>{theme.name}</button>)}</div></fieldset>
    <label>Reading font <select value={settings.readingFont} onChange={event => update('readingFont', event.target.value)}><option value="serif">Book serif</option><option value="sans">Clean sans</option><option value="rounded">Rounded</option><option value="classic">Classic</option><option value="mono">Typewriter</option></select></label>
  </section>
}
