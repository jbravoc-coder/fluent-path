import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { User } from 'lucide-react'
import { catalog } from '../data/catalog'
import { useAuth, useSession } from '../state/auth'
import { useLibrary } from '../state/library'
import Brand from '../components/Brand'
import BackupPanel from '../features/backup/BackupPanel'
import { THEMES } from '../miniapps/speed-reader/SettingsPanel'
import { loadSettings, saveReaderAppearance, SETTINGS_KEY, type ReaderSettings } from '../miniapps/speed-reader/reader-model'

export default function Profile() {
  const navigate = useNavigate()
  const [readerSettings, setReaderSettings] = useState(loadSettings)
  const [appearanceError, setAppearanceError] = useState('')
  const refreshReaderSettings = () => setReaderSettings(loadSettings())
  const onRestored = () => { refreshReaderSettings(); window.dispatchEvent(new Event('appearance:changed')) }
  useEffect(() => {
    const onStorage = (event: StorageEvent) => { if (event.key === SETTINGS_KEY || event.key === null) refreshReaderSettings() }
    window.addEventListener('storage', onStorage)
    window.addEventListener('focus', refreshReaderSettings)
    return () => { window.removeEventListener('storage', onStorage); window.removeEventListener('focus', refreshReaderSettings) }
  }, [])
  function updateAppearance(patch: Partial<Pick<ReaderSettings, 'theme' | 'dark' | 'readingFont' | 'font'>>) {
    try { setReaderSettings(saveReaderAppearance(patch)); window.dispatchEvent(new Event('appearance:changed')); setAppearanceError('') }
    catch { setAppearanceError('Could not save reader appearance. Check your browser storage or restore a backup.') }
  }
  const { user, guest, signedIn } = useSession()
  const signOut = useAuth((s) => s.signOut)
  const startupApp = useLibrary((s) => s.startupApp)
  const setStartupApp = useLibrary((s) => s.setStartupApp)

  const name = signedIn ? user!.name : guest ? 'Guest' : 'Signed out'
  const sub = signedIn ? user!.email : guest ? 'Guest mode' : 'Sign in or keep exploring'
  const initials = signedIn ? user!.name.slice(0, 1).toUpperCase() : guest ? 'G' : null

  return (
    <main className="screen">
      <header className="topbar">
        <Brand />
        <span className="topbar-chip">{signedIn ? 'Account' : guest ? 'Guest' : 'Signed out'}</span>
      </header>

      <div style={{ padding: '0 0 16px' }}>
        <h1 style={{ fontSize: 30 }}>{'Settings'}</h1>
      </div>

      <div className="card card--gradient" style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <div className="avatar" style={{ width: 56, height: 56, fontSize: 20 }}>
          {initials ?? <User size={22} strokeWidth={1.8} aria-hidden="true" />}
        </div>
        <div style={{ flex: 1 }}>
          <h2 style={{ fontSize: 20 }}>{name}</h2>
          <p className="note">{sub}</p>
        </div>
        {signedIn && <span className="pill pill--account">{user!.plan === 'pro' ? 'Pro' : 'Free'}</span>}
        {guest && <span className="pill pill--guest">{'Guest'}</span>}
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <h3 style={{ fontSize: 15, marginBottom: 8 }}>{'Startup app'}</h3>
        <p className="note" style={{ marginBottom: 12 }}>{'Choose what opens when you enter FluentPath on this device. You can return home from the top bar.'}</p>
        <label className="field">Open on startup
          <select aria-label={'Startup app'} value={startupApp || ''} onChange={(e) => setStartupApp(e.target.value || null)}>
            <option value="">{'Home'}</option>
            {catalog.map((app) => <option key={app.id} value={app.id}>{app.name}</option>)}
          </select>
        </label>
      </div>

      <section className="card reader-appearance" id="reader-appearance" aria-labelledby="reader-appearance-title">
        <h2 id="reader-appearance-title">Appearance</h2>
        <p className="note">Choose a theme for the whole workspace. Reading font and text size apply to Speed Reader; individual readings may have their own saved size.</p>
        <fieldset className="appearance-themes"><legend>Theme</legend><div className="appearance-theme-grid">{THEMES.map(theme => <button key={theme.id} type="button" className="appearance-theme" aria-pressed={readerSettings.theme === theme.id} onClick={() => updateAppearance({ theme: theme.id, dark: theme.dark })}><span className="appearance-swatch" style={{ color: theme.ink, background: theme.panel, borderColor: theme['button-line'] }}><b style={{ color: theme.stress }}>A</b>a</span>{theme.name}</button>)}</div></fieldset>
        <label className="appearance-field">Reading font<select value={readerSettings.readingFont} onChange={event => updateAppearance({ readingFont: event.target.value })}><option value="serif">Book serif</option><option value="sans">Clean sans</option><option value="rounded">Rounded</option><option value="classic">Classic</option><option value="mono">Typewriter</option></select></label>
        <label className="appearance-field">Text size <span><input type="range" min="28" max="88" step="2" value={readerSettings.font} onChange={event => updateAppearance({ font: event.target.value })} /><output>{readerSettings.font} px</output></span></label>
        {appearanceError && <p role="alert" className="appearance-error">{appearanceError}</p>}
      </section>

      <section className="card settings-services"><h2>Services &amp; Integrations</h2><p className="note">Manage AI providers, external lookups, and speech services.</p><Link className="btn" to="/settings/services">Manage services</Link></section>

      <BackupPanel onRestored={onRestored} />

      <div className="card" style={{ marginTop: 14 }}>
        <div className="cta-row">
          {!signedIn && (
            <button className="btn btn--primary" onClick={() => navigate('/login')}>
              Sign in
            </button>
          )}
          {signedIn && (
            <button className="btn" onClick={() => { void signOut().catch(() => alert('Could not sign out. Please try again.')) }}>
              Sign out
            </button>
          )}
          {guest && (
            <button className="btn" onClick={() => { signOut(); navigate('/login') }}>
              Create account
            </button>
          )}
          <button
            className="btn"
            onClick={async () => {
              try {
                const regs = await navigator.serviceWorker.getRegistrations()
                await Promise.all(regs.map((r) => r.unregister()))
                const keys = await caches.keys()
                await Promise.all(keys.map((k) => caches.delete(k)))
              } catch {}
              location.reload()
            }}
          >
            Update app
          </button>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <h3 style={{ fontSize: 15, marginBottom: 8 }}>{'How FluentPath works'}</h3>
        <p className="note">
          {'Choose an activity on Home to practice English. Your local data stays on this device; use backup to keep a copy.'}
        </p>
      </div>

      <p className="note" style={{ marginTop: 20 }}>
        FluentPath · Small apps. Real impact. · v0.1.0
        <br />
        Build {__BUILD__.slice(0, 16).replace('T', ' ')}
      </p>
    </main>
  )
}
