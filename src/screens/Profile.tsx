import { useNavigate } from 'react-router-dom'
import { User } from 'lucide-react'
import { catalog, installedApps } from '../data/catalog'
import { useAuth, useSession } from '../state/auth'
import { useLibrary } from '../state/library'
import Brand from '../components/Brand'
import BackupPanel from '../features/backup/BackupPanel'

export default function Profile() {
  const navigate = useNavigate()
  const { user, guest, signedIn } = useSession()
  const signOut = useAuth((s) => s.signOut)
  const installed = useLibrary((s) => s.installed)
  const reset = useLibrary((s) => s.reset)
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
        <h1 style={{ fontSize: 30 }}>{'Your account'}</h1>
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
        <ul className="rows">
          <li className="row">
            <div>
              <div className="row-label">{'Apps on your home'}</div>
              <div className="row-sub">{`${catalog.length} in the catalog`}</div>
            </div>
            <span className="row-value">{installedApps(installed).length}</span>
          </li>
          <li className="row">
            <div>
              <div className="row-label">{'Apps requiring an account'}</div>
              <div className="row-sub">{'require signing in'}</div>
            </div>
            <span className="row-value">{catalog.filter((a) => a.access === 'account').length}</span>
          </li>
          <li className="row">
            <div>
              <div className="row-label">{'Free apps'}</div>
              <div className="row-sub">{'no registration'}</div>
            </div>
            <span className="row-value">{catalog.filter((a) => a.access === 'guest').length}</span>
          </li>
        </ul>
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

      <BackupPanel />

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
          <button
            className="btn btn--danger"
            onClick={() => {
              if (confirm('Reset your library to the preinstalled apps?')) reset()
            }}
          >
            Reset library
          </button>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <h3 style={{ fontSize: 15, marginBottom: 8 }}>{'How FluentPath works'}</h3>
        <p className="note">
          {'Install apps from the store to add them to your home. Discover apps by swiping through the vertical feed. Apps are independent modules. Your local data stays on this device.'}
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
