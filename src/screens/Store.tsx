import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search, SlidersHorizontal, Sparkles, User, X } from 'lucide-react'
import { catalog } from '../data/catalog'
import { categoryLabels } from '../data/categories'
import { useLibrary } from '../state/library'
import { useSession } from '../state/auth'
import { useToast } from '../state/toast'
import AppIcon from '../components/AppIcon'
import Brand from '../components/Brand'

type Mode = 'all' | 'free' | 'installed' | 'new'

export default function Store() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState<Mode>('all')
  const installed = useLibrary((s) => s.installed)
  const opens = useLibrary((s) => s.opens) ?? {}
  const install = useLibrary((s) => s.install)
  const uninstall = useLibrary((s) => s.uninstall)
  const showToast = useToast((s) => s.show)
  const { user, guest, signedIn } = useSession()

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    return catalog.filter((a) => {
      const okMode =
        mode === 'all' ||
        (mode === 'free' && a.access === 'guest') ||
        (mode === 'installed' && installed.includes(a.id)) ||
        (mode === 'new' && installed.includes(a.id) && (opens[a.id] ?? 0) === 0)
      const haystack = `${a.name} ${a.tagline} ${a.description} ${a.tags.join(' ')}`.toLowerCase()
      return okMode && haystack.includes(q)
    })
  }, [query, mode, installed, opens])

  const featured = (results.filter((a) => !installed.includes(a.id)).length
    ? results.filter((a) => !installed.includes(a.id))
    : results
  ).slice(0, 4)
  const list = results.filter((a) => !featured.some((f) => f.id === a.id))

  const onInstall = (id: string, name: string) => {
    install(id)
    showToast(`${name} añadida a tu home`)
  }
  const onUninstall = (id: string, name: string) => {
    uninstall(id)
    showToast(`${name} quitada de tu home`, 'info')
  }

  const firstName = signedIn ? user!.name.split(' ')[0] : guest ? 'invitado' : ''
  const initials = user?.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <main className="screen">
      <header className="topbar">
        <Brand />
        <Link to="/profile" className="avatar" aria-label="Perfil">
          {initials ?? <User size={18} strokeWidth={1.8} aria-hidden="true" />}
        </Link>
      </header>

      <div className="store-head">
        <p className="eyebrow">Tienda</p>
        <h1>
          Hola{firstName ? `, ${firstName}` : ''}
          <Sparkles size={18} strokeWidth={1.8} aria-hidden="true" style={{ color: 'var(--accent)' }} />
        </h1>
        <p>
          {catalog.length} apps · {installed.length} en tu home
        </p>
      </div>

      <div className="store-search-row">
        <div className="search-wrap">
          <Search size={16} strokeWidth={1.9} aria-hidden="true" />
          <input
            className="search-input"
            type="search"
            placeholder="Buscar apps y herramientas"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar apps"
          />
          {query && (
            <button className="search-clear" onClick={() => setQuery('')} aria-label="Borrar búsqueda">
              <X size={15} />
            </button>
          )}
        </div>
        <button
          className={`filter-btn${mode !== 'all' ? ' on' : ''}`}
          aria-pressed={mode !== 'all'}
          aria-label="Limpiar filtros"
          onClick={() => setMode('all')}
        >
          <SlidersHorizontal size={17} strokeWidth={1.9} />
        </button>
      </div>

      <div className="section-head" style={{ marginTop: 18 }}>
        <h2>Apps</h2>
        <span className="section-count">{results.length}</span>
      </div>

      <div className="chips pills-row" role="group" aria-label="Filtros">
        <button className="pill-filter pf--blue" aria-pressed={mode === 'all'} onClick={() => setMode('all')}>
          <span className="pf-ico"><Sparkles size={13} strokeWidth={2.2} /></span> Todo
        </button>
        <button className="pill-filter pf--orange" aria-pressed={mode === 'free'} onClick={() => setMode('free')}>
          <span className="pf-ico"><Sparkles size={13} strokeWidth={2.2} /></span> Libres
        </button>
        <button className="pill-filter pf--green" aria-pressed={mode === 'installed'} onClick={() => setMode('installed')}>
          <span className="pf-ico"><Sparkles size={13} strokeWidth={2.2} /></span> Instaladas
        </button>
        <button className="pill-filter pf--purple" aria-pressed={mode === 'new'} onClick={() => setMode('new')}>
          <span className="pf-ico"><Sparkles size={13} strokeWidth={2.2} /></span> Nuevas
        </button>
      </div>

      {featured.length > 0 && (
        <section className="feat-rail" aria-label="Destacadas">
          {featured.map((app) => {
            const isInstalled = installed.includes(app.id)
            return (
              <article key={app.id} className="feat-card" style={{ '--c': app.accent } as React.CSSProperties}>
                <div className="feat-top">
                  <span className="feat-icon" aria-hidden="true">
                    <AppIcon name={app.icon} size={34} strokeWidth={1.6} />
                  </span>
                  <span className="feat-cat">{categoryLabels[app.category]}</span>
                </div>
                <h3>{app.name}</h3>
                <p className="feat-by">por FluentPath</p>
                <p>{app.tagline}</p>
                <div className="feat-meta">
                  <span>{app.access === 'guest' ? 'Libre' : 'Con cuenta'}</span>
                  <span>·</span>
                  <span>{app.sizeLabel}</span>
                </div>
                <div className="feat-actions">
                  {isInstalled ? (
                    <button className="btn btn--sm feat-btn" onClick={() => navigate(`/app/${app.id}`)}>
                      Abrir
                    </button>
                  ) : (
                    <button className="btn btn--sm feat-btn" onClick={() => onInstall(app.id, app.name)}>
                      Instalar
                    </button>
                  )}
                  <button className="feat-link" onClick={() => navigate(`/app/${app.id}`)}>
                    Probar
                  </button>
                </div>
              </article>
            )
          })}
        </section>
      )}

      {results.length === 0 && (
        <div className="empty">
          <strong>Sin resultados</strong>
          Prueba otra búsqueda o filtro.
          <div className="cta-row" style={{ justifyContent: 'center', marginTop: 12 }}>
            <button className="btn btn--sm" onClick={() => { setQuery(''); setMode('all') }}>
              Limpiar filtros
            </button>
          </div>
        </div>
      )}

      {list.length > 0 && (
        <div className="section-head" style={{ marginTop: 22 }}>
          <h2>{featured.length ? 'Más apps' : 'Resultados'}</h2>
          <span className="section-count">{list.length}</span>
        </div>
      )}

      {list.map((app) => {
        const isInstalled = installed.includes(app.id)
        return (
          <article key={app.id} className="store-card">
            <div className="sc-icon" aria-hidden="true">
              <AppIcon name={app.icon} size={24} />
            </div>
            <div>
              <h3>
                <Link to={`/app/${app.id}`}>{app.name}</Link>
              </h3>
              <p className="sc-tagline">{app.tagline}</p>
              <div className="sc-meta">
                <span className={`pill pill--${app.access === 'guest' ? 'guest' : 'account'}`}>
                  {app.access === 'guest' ? 'Libre' : 'Con cuenta'}
                </span>
                <span className="tag">{categoryLabels[app.category]}</span>
                <span className="tag">{app.sizeLabel}</span>
              </div>
            </div>
            <div className="store-actions">
              {isInstalled ? (
                <>
                  <button className="btn btn--primary btn--sm" onClick={() => navigate(`/app/${app.id}`)}>
                    Abrir
                  </button>
                  <button className="btn btn--ghost btn--sm" onClick={() => onUninstall(app.id, app.name)}>
                    Quitar
                  </button>
                </>
              ) : (
                <>
                  <button className="btn btn--primary btn--sm" onClick={() => onInstall(app.id, app.name)}>
                    Instalar
                  </button>
                  <button className="btn btn--ghost btn--sm" onClick={() => navigate(`/app/${app.id}`)}>
                    Probar
                  </button>
                </>
              )}
            </div>
          </article>
        )
      })}

      <p className="note" style={{ marginTop: 18 }}>
        Instalar fija la app en tu home. Todas las apps viven en el catálogo y se añaden a tu
        biblioteca local.
      </p>
    </main>
  )
}
