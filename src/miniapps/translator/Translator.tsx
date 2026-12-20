import { useEffect, useRef, useState, type FormEvent } from 'react'
import { translateToEnglish } from './service'
import { useServices } from '../../features/services/store'
import '../practice/practice.css'

export default function Translator() {
  const translationEnabled = useServices(state => state.translationEnabled)
  const [text, setText] = useState('')
  const [result, setResult] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  useEffect(() => { if (!translationEnabled) { pending.current?.abort(); pending.current = null; setBusy(false); setError('Translation is disabled in Services & Integrations.') } }, [translationEnabled])
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (!translationEnabled) { setError('Translation is disabled in Services & Integrations.'); return } pending.current?.abort(); const controller = new AbortController(); pending.current = controller
    setError(''); setResult(''); setBusy(true)
    try { const translated = await translateToEnglish(text, controller.signal); if (!controller.signal.aborted) setResult(translated) }
    catch (failure) { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Translation failed.') }
    finally { if (!controller.signal.aborted) { setBusy(false); pending.current = null } }
  }
  return <main className="practice-page"><header><p className="practice-kicker">ENGLISH PRACTICE</p><h1>Translate to English</h1><p>Translate short passages into English and use the result to practice.</p></header><section className="practice-card"><p>Text is sent to the external MyMemory translation service when you select Translate. Avoid submitting private information.</p><form onSubmit={submit}><label htmlFor="translate-source">Source text</label><textarea id="translate-source" disabled={busy} value={text} onChange={event => setText(event.target.value)} placeholder="Enter text to translate" /><p>{new TextEncoder().encode(text.trim()).length} / 500 bytes · Source: Spanish · Target: English</p><button type="submit" disabled={!translationEnabled || busy || !text.trim() || new TextEncoder().encode(text.trim()).length > 500}>{busy ? 'Translating…' : 'Translate'}</button></form>{error && <p role="alert" className="practice-error">{error}</p>}{result && <div aria-live="polite"><h2>English translation</h2><p className="translation-result">{result}</p></div>}<p>Translations can be imperfect. Check important wording with a trusted source.</p></section></main>
}
