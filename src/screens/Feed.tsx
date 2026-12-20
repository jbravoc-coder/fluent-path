import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Share2,
} from 'lucide-react'
import { catalog, installedApps } from '../data/catalog'
import { useLibrary } from '../state/library'
import AppIcon from '../components/AppIcon'
import ShareSheet from '../components/ShareSheet'
import { categoryLabels } from '../data/categories'
import { appUrl, shareApp } from '../lib/share'

export default function Feed() {
  const navigate = useNavigate()
  const installed = useLibrary((s) => s.installed)
  const install = useLibrary((s) => s.install)
  const uninstall = useLibrary((s) => s.uninstall)
  const scroller = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const [shared, setShared] = useState<string | null>(null)
  const [sheet, setSheet] = useState<{ url: string; title: string } | null>(null)

  const availableInstalled = installedApps(installed)
  const apps = (availableInstalled.length ? availableInstalled : catalog).slice(0, 12)

  const goTo = useCallback(
    (i: number) => {
      const el = scroller.current
      if (!el) return
      const target = Math.max(0, Math.min(apps.length - 1, i))
      el.scrollTo({ top: target * el.clientHeight, behavior: 'smooth' })
    },
    [apps.length],
  )

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const onScroll = () => {
      const h = el.clientHeight || 1
      setIndex(Math.max(0, Math.min(apps.length - 1, Math.round(el.scrollTop / h))))
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [apps.length])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault()
        goTo(index + 1)
      }
      if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault()
        goTo(index - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, goTo])

  const share = async (id: string, name: string) => {
    const url = appUrl(id)
    const result = await shareApp(url, name)
    if (result === 'manual') {
      setSheet({ url, title: name })
      return
    }
    if (result === 'copied') {
      setShared(id)
      window.setTimeout(() => setShared(null), 1600)
    }
  }

  return (
    <main className="screen screen--flush feed-page">
      <header className="feed-head">
        <div>
          <p className="eyebrow">Discover</p>
          <h1>Feed</h1>
        </div>
        <span className="feed-hint">Swipe ↑↓</span>
      </header>

      <div className="feed-stage">
        <div className="feed-frame">
          <div className="feed-scroll" ref={scroller}>
            {apps.map((app) => {
              const isInstalled = installed.includes(app.id)
              return (
                <section
                  key={app.id}
                  className="slide"
                  style={{ '--slide-accent': app.accent } as React.CSSProperties}
                  aria-label={app.name}
                >
                  <div className="slide-art">
                    <AppIcon name={app.icon} size={92} strokeWidth={1.1} />
                  </div>

                  <div className="slide-body">
                    <div className="slide-creator">
                      <img src="/icon.svg" alt="" width={26} height={26} />
                      <span>@fluentpath</span>
                      <span className="slide-creator-tag">{categoryLabels[app.category]}</span>
                    </div>
                    <h2>{app.name}</h2>
                    <p>{app.tagline}</p>
                    <div className="slide-chips">
                      <span className={`pill pill--${app.access === 'guest' ? 'guest' : 'account'}`}>
                        {app.access === 'guest' ? 'Free' : 'Account required'}
                      </span>
                      <span className="tag">{app.sizeLabel}</span>
                    </div>
                    <button className="btn btn--primary btn--sm" onClick={() => navigate(`/app/${app.id}`)}>
                      Open
                    </button>
                  </div>

                  <div className="feed-rail">
                    <button
                      className="rail-btn"
                      onClick={() => (isInstalled ? uninstall(app.id) : install(app.id))}
                      aria-label={isInstalled ? 'Remove from home' : 'Install on home'}
                    >
                      <span className="rail-icon">
                        {isInstalled ? <BookmarkCheck size={22} /> : <Bookmark size={22} />}
                      </span>
                      <span className="rail-label">{isInstalled ? 'Remove' : 'Install'}</span>
                    </button>
                    <button className="rail-btn" onClick={() => share(app.id, app.name)} aria-label="Share">
                      <span className="rail-icon"><Share2 size={21} /></span>
                      <span className="rail-label">{shared === app.id ? 'Copied' : 'Share'}</span>
                    </button>
                    <button className="rail-btn" onClick={() => navigate(`/app/${app.id}`)} aria-label="Open">
                      <span className="rail-icon"><ExternalLink size={21} /></span>
                      <span className="rail-label">Open</span>
                    </button>
                  </div>
                </section>
              )
            })}
          </div>

          <div className="feed-arrows">
            <button
              className="icon-btn"
              onClick={() => goTo(index - 1)}
              disabled={index === 0}
              aria-label="Previous"
            >
              <ChevronUp size={18} />
            </button>
            <button
              className="icon-btn"
              onClick={() => goTo(index + 1)}
              disabled={index >= apps.length - 1}
              aria-label="Next"
            >
              <ChevronDown size={18} />
            </button>
          </div>

          <span className="feed-count" aria-hidden="true">
            {String(Math.min(index + 1, apps.length)).padStart(2, '0')} / {String(apps.length).padStart(2, '0')}
          </span>
        </div>
      </div>

      {sheet && <ShareSheet url={sheet.url} title={sheet.title} onClose={() => setSheet(null)} />}
    </main>
  )
}
