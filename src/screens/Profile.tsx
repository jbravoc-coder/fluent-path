import { useLocale } from '../state/locale'
import { useNavigate } from 'react-router-dom'
import { User } from 'lucide-react'
import { catalog } from '../data/catalog'
import { useAuth, useSession } from '../state/auth'
import { useLibrary } from '../state/library'
import Brand from '../components/Brand'
import BackupPanel from '../features/backup/BackupPanel'

export default function Profile() {
  const navigate = useNavigate()
  const locale = useLocale((s) => s.locale)
  const setLocale = useLocale((s) => s.setLocale)
  const { user, guest, signedIn } = useSession()
  const signOut = useAuth((s) => s.signOut)
  const installed = useLibrary((s) => s.installed)
  const reset = useLibrary((s) => s.reset)
  const startupApp = useLibrary((s) => s.startupApp)
  const setStartupApp = useLibrary((s) => s.setStartupApp)

  const t = (es: string, en: string) => locale === 'en' ? en : es
  const name = signedIn ? user!.name : guest ? t('Invitado', 'Guest') : t('Sin sesión', 'Signed out')
  const sub = signedIn ? user!.email : guest ? t('Modo invitado', 'Guest mode') : t('Inicia sesión o sigue explorando', 'Sign in or keep exploring')
  const initials = signedIn ? user!.name.slice(0, 1).toUpperCase() : guest ? 'G' : null

  return (
    <main className="screen">
      <header className="topbar">
        <Brand />
        <span className="topbar-chip">{signedIn ? t('Cuenta', 'Account') : guest ? t('Invitado', 'Guest') : t('Sin sesión', 'Signed out')}</span>
      </header>

      <div style={{ padding: '0 0 16px' }}>
        <h1 style={{ fontSize: 30 }}>{t('Tu cuenta', 'Your account')}</h1>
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
        {guest && <span className="pill pill--guest">{t('Invitado', 'Guest')}</span>}
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <ul className="rows">
          <li className="row">
            <div>
              <div className="row-label">{t('Apps en tu home', 'Apps on your home')}</div>
              <div className="row-sub">{locale === 'en' ? `${catalog.length} in the catalog` : `de ${catalog.length} en el catálogo`}</div>
            </div>
            <span className="row-value">{installed.length}</span>
          </li>
          <li className="row">
            <div>
              <div className="row-label">{t('Apps con cuenta', 'Apps requiring an account')}</div>
              <div className="row-sub">{t('requieren iniciar sesión', 'require signing in')}</div>
            </div>
            <span className="row-value">{catalog.filter((a) => a.access === 'account').length}</span>
          </li>
          <li className="row">
            <div>
              <div className="row-label">{t('Apps libres', 'Free apps')}</div>
              <div className="row-sub">{t('sin registro', 'no registration')}</div>
            </div>
            <span className="row-value">{catalog.filter((a) => a.access === 'guest').length}</span>
          </li>
        </ul>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <h3 style={{ fontSize: 15, marginBottom: 8 }}>{t('App de inicio', 'Startup app')}</h3>
        <p className="note" style={{ marginBottom: 12 }}>{t('Elige qué abrir al entrar a Mini en este dispositivo. Puedes volver al inicio de Mini desde la barra superior.', 'Choose what opens when you enter Mini on this device. You can return to Mini home from the top bar.')}</p>
        <label className="field">Abrir al iniciar
          <select aria-label={t('App de inicio', 'Startup app')} value={startupApp || ''} onChange={(e) => setStartupApp(e.target.value || null)}>
            <option value="">{t('Inicio de Mini', 'Mini home')}</option>
            {catalog.map((app) => <option key={app.id} value={app.id}>{app.name}</option>)}
          </select>
        </label>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <label className="field">{locale === 'en' ? 'Language' : 'Idioma'}
          <select aria-label={locale === 'en' ? 'Language' : 'Idioma'} value={locale} onChange={(e) => setLocale(e.target.value as 'es' | 'en')}>
            <option value="es">Español</option><option value="en">English</option>
          </select>
        </label>
      </div>

      <BackupPanel />

      <div className="card" style={{ marginTop: 14 }}>
        <div className="cta-row">
          {!signedIn && (
            <button className="btn btn--primary" onClick={() => navigate('/login')}>
              Iniciar sesión
            </button>
          )}
          {signedIn && (
            <button className="btn" onClick={() => { void signOut().catch(() => alert('No se pudo cerrar sesión. Inténtalo nuevamente.')) }}>
              Cerrar sesión
            </button>
          )}
          {guest && (
            <button className="btn" onClick={() => { signOut(); navigate('/login') }}>
              Crear cuenta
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
            Actualizar app
          </button>
          <button
            className="btn btn--danger"
            onClick={() => {
              if (confirm('¿Restablecer tu biblioteca a las apps preinstaladas?')) reset()
            }}
          >
            Restablecer biblioteca
          </button>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <h3 style={{ fontSize: 15, marginBottom: 8 }}>{t('Cómo funciona Mini', 'How Mini works')}</h3>
        <p className="note">
          {t('Instalas apps desde la tienda y aparecen en tu home. El feed es la vista vertical para descubrir apps deslizando. Las apps están organizadas como módulos independientes. Tus datos locales permanecen en este dispositivo.', 'Install apps from the store to add them to your home. Discover apps by swiping through the vertical feed. Apps are independent modules. Your local data stays on this device.')}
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
