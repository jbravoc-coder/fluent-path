import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Brand from '../components/Brand'
import { providerFamily, useServiceKeys, useServices } from '../features/services/store'
import { loadSettings, saveReaderAppearance, SETTINGS_KEY } from '../miniapps/speed-reader/reader-model'
import { selectedService } from '../miniapps/speed-reader/ai'

export default function Services() {
  const [settings, setSettings] = useState(loadSettings)
  const [error, setError] = useState('')
  const family = providerFamily(settings.aiProvider)
  const key = useServiceKeys(state => state.keys[family])
  const setKey = useServiceKeys(state => state.setKey)
  const clearKeys = useServiceKeys(state => state.clearKeys)
  const dictionaryEnabled = useServices(state => state.dictionaryEnabled)
  const translationEnabled = useServices(state => state.translationEnabled)
  const setDictionaryEnabled = useServices(state => state.setDictionaryEnabled)
  const setTranslationEnabled = useServices(state => state.setTranslationEnabled)
  useEffect(() => {
    const refresh = (event: StorageEvent) => { if (event.key === SETTINGS_KEY || event.key === null) setSettings(loadSettings()) }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])
  function setProvider(aiProvider: string) {
    try { setSettings(saveReaderAppearance({ aiProvider })); setError('') }
    catch { setError('Could not save the provider. Check browser storage or restore a backup.') }
  }
  return <main className="screen services-screen">
    <header className="topbar"><Brand /><Link className="btn btn--sm" to="/profile"><ArrowLeft size={16} aria-hidden="true" /> Settings</Link></header>
    <div className="services-intro"><h1>Services &amp; Integrations</h1><p>Control the services that support your English practice.</p></div>
    <section className="card service-card"><h2>AI provider</h2><p className="note">Optional for generating readings, stress marks, and feedback. When you use an AI action, its text and your key are sent to the selected provider. Provider charges may apply.</p>
      <label className="service-field">Provider and model<select value={settings.aiProvider} onChange={event => setProvider(event.target.value)}><option value="groq">Groq · GPT-OSS 120B</option><option value="deepseek">DeepSeek Flash</option><option value="deepseek-v4-pro">DeepSeek V4 Pro</option></select></label>
      <label className="service-field">{family === 'groq' ? 'Groq' : 'DeepSeek'} API key<input type="password" autoComplete="off" value={key} onChange={event => setKey(family, event.target.value)} /></label>
      <p className="service-status" role="status">{key.trim() ? 'Key entered for this session. Connection not tested.' : 'No key entered for this provider.'}</p><p className="note">Keys stay in memory for this open app session. They are not saved, backed up, or shared with a provider until you use a feature.</p><button type="button" className="btn btn--sm" onClick={clearKeys}>Clear session keys</button>{error && <p role="alert" className="appearance-error">{error}</p>}
      <p className="note service-model">Selected model: {selectedService(settings.aiProvider).model}. You can also edit these settings in the reader while working on a draft.</p>
    </section>
    <section className="card service-card"><div className="service-row"><div><h2>Dictionary</h2><p className="note">Free Dictionary looks up selected English words in Speed Reader. The selected word is sent to the external service.</p></div><label className="service-switch"><input type="checkbox" checked={dictionaryEnabled} onChange={event => setDictionaryEnabled(event.target.checked)} /> Enable lookup</label></div><p className="note">The optional Cambridge link opens its own website.</p></section>
    <section className="card service-card"><div className="service-row"><div><h2>Translation</h2><p className="note">MyMemory translates text you submit in English Translator. Submitted text is sent to the external service.</p></div><label className="service-switch"><input type="checkbox" checked={translationEnabled} onChange={event => setTranslationEnabled(event.target.checked)} /> Enable translation</label></div><Link className="service-link" to="/app/translator">Open English Translator →</Link></section>
    <section className="card service-card"><h2>Speech and audio</h2><p className="note">Browser voices and local Kokoro audio are selected within each activity. Local speech models may need an initial download. Optional Groq speech and transcription send the passage or recording to Groq when you choose those actions; charges may apply. Their Groq key is shared for this session.</p><Link className="service-link" to="/app/speed-reader">Open Speed Reader →</Link></section>
    <section className="card service-card"><h2>Account sign-in</h2><p className="note">Optional sign-in uses the Supabase service configured by the app operator. Guest practice is available without signing in; signing in does not enable automatic synchronization.</p></section>
    <section className="card service-card"><h2>Reading sources</h2><p className="note">Optional online reading searches and imports contact their selected source, such as Simple English Wikipedia. Search terms are sent when you search.</p></section>
  </main>
}
