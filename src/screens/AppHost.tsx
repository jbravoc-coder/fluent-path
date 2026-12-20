import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Bookmark, BookmarkCheck, House, Lock, Share2 } from 'lucide-react'
import { appById } from '../data/catalog'
import { useSession } from '../state/auth'
import AppIcon from '../components/AppIcon'
import ShareSheet from '../components/ShareSheet'
import { appUrl, shareApp } from '../lib/share'
import { useLibrary } from '../state/library'
import { useLocale } from '../state/locale'
import { useToast } from '../state/toast'
import { ReactMiniApp } from '../miniapps/registry'

type MiniTheme = { color: string; dark: boolean }

export default function AppHost() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const app = appById(id)
  const { signedIn, ready } = useSession()
  const [sheet, setSheet] = useState<{ url: string; title: string } | null>(null)
  const locale = useLocale((s) => s.locale)
  const startupApp = useLibrary((s) => s.startupApp)
  const setStartupApp = useLibrary((s) => s.setStartupApp)
  const installed = useLibrary((s) => s.installed)
  const install = useLibrary((s) => s.install)
  const uninstall = useLibrary((s) => s.uninstall)
  const showToast = useToast((s) => s.show)
  const markOpened = useLibrary((s) => s.markOpened)
  const [theme, setTheme] = useState<MiniTheme | null>(null)

  useEffect(() => {
    if (app) markOpened(app.id)
  }, [app, markOpened])

  useLayoutEffect(() => {
    if (id !== 'speed-reader') return
    const onThemeChange = (event: Event) => {
      const detail = (event as CustomEvent<MiniTheme | null>).detail
      if (!detail) { setTheme(null); return }
      if (typeof detail.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(detail.color)) setTheme({ color: detail.color, dark: detail.dark === true })
    }
    window.addEventListener('reader:theme', onThemeChange)
    return () => { window.removeEventListener('reader:theme', onThemeChange); setTheme(null) }
  }, [id])

  if (!app) {
    return (
      <div className="apphost">
        <div className="apphost-bar">
          <button className="icon-btn" onClick={() => navigate('/home')} aria-label="Volver">
            <ArrowLeft size={18} strokeWidth={1.8} aria-hidden="true" />
          </button>
          <strong>App no encontrada</strong>
        </div>
        <div className="gate">
          <p>Esta miniapp no existe en el catálogo.</p>
          <Link className="btn btn--primary" to="/store">Ir a la tienda</Link>
        </div>
      </div>
    )
  }

  const blocked = app.access === 'account' && !signedIn

  return (
    <div className="apphost">
      <div
        className={`apphost-bar${theme ? ' apphost-bar--themed' : ''}${theme?.dark ? ' apphost-bar--dark' : ''}`}
        style={theme ? ({ '--app-bar-bg': theme.color } as CSSProperties) : undefined}
      >
        <button className="icon-btn" onClick={() => navigate('/home')} aria-label="Volver">
          <ArrowLeft size={18} strokeWidth={1.8} aria-hidden="true" />
        </button>
        <span style={{ display: 'inline-flex', color: 'var(--muted)' }}>
          <AppIcon name={app.icon} size={19} />
        </span>
        <strong style={{ flex: 1 }}>{app.name}</strong>
        <button
          className={`icon-btn startup-toggle${startupApp === app.id ? ' startup-toggle--active' : ''}`}
          aria-label={startupApp === app.id ? (locale === 'en' ? 'Remove as startup app' : 'Quitar como app de inicio') : (locale === 'en' ? 'Set as startup app' : 'Usar como app de inicio')}
          title={startupApp === app.id ? (locale === 'en' ? 'Remove as startup app' : 'Quitar como app de inicio') : (locale === 'en' ? 'Set as startup app' : 'Usar como app de inicio')}
          aria-pressed={startupApp === app.id}
          onClick={() => {
            const selected = startupApp === app.id
            setStartupApp(selected ? null : app.id)
            showToast(selected ? (locale === 'en' ? 'Mini home will open on startup' : 'Mini abrirá en su inicio') : (locale === 'en' ? `${app.name} will open on startup` : `${app.name} se abrirá al iniciar`))
          }}
        >
          <House size={17} strokeWidth={1.8} aria-hidden="true" />
        </button>
        <button
          className="icon-btn"
          aria-label={installed.includes(app.id) ? `Quitar ${app.name} del home` : `Instalar ${app.name}`}
          onClick={() => {
            const on = installed.includes(app.id)
            if (on) { uninstall(app.id); showToast(`${app.name} quitada de tu home`, 'info') }
            else { install(app.id); showToast(`${app.name} añadida a tu home`) }
          }}
        >
          {installed.includes(app.id)
            ? <BookmarkCheck size={17} strokeWidth={1.8} />
            : <Bookmark size={17} strokeWidth={1.8} />}
        </button>
        <button
          className="icon-btn"
          aria-label={`Compartir ${app.name}`}
          onClick={async () => {
            const url = appUrl(app.id)
            const result = await shareApp(url, app.name)
            if (result === 'manual') setSheet({ url, title: app.name })
          }}
        >
          <Share2 size={17} strokeWidth={1.8} />
        </button>
        {app.access === 'guest' && <span className="pill pill--guest">Libre</span>}
      </div>

      <div className="apphost-body">
        {!ready && app.access === 'account' ? <div className="gate">Comprobando sesión…</div> : blocked ? (
          <div className="gate">
            <span className="gate-icon" aria-hidden="true">
              <Lock size={40} strokeWidth={1.6} />
            </span>
            <h2>Necesitas una cuenta</h2>
            <p>
              <strong>{app.name}</strong> guarda datos asociados a tu cuenta. Inicia sesión para
              usarla, o continúa explorando el resto de apps libres.
            </p>
            <div className="cta-row" style={{ justifyContent: 'center' }}>
              <Link className="btn btn--primary" to={`/login?next=/app/${app.id}`}>
                Iniciar sesión
              </Link>
              <Link className="btn" to="/store">Ver apps libres</Link>
            </div>
          </div>
        ) : app.kind === 'react' ? (
          <ReactMiniApp id={app.id} />
        ) : (
          <div className="gate"><p>Esta app aún no está disponible.</p></div>
        )}
      </div>

      {sheet && <ShareSheet url={sheet.url} title={sheet.title} onClose={() => setSheet(null)} />}
    </div>
  )
}
