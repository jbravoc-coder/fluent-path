import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, BookOpen, Search, Sparkles, X } from 'lucide-react'
import { appById, catalog } from '../data/catalog'
import { categoryLabels } from '../data/categories'
import { useLibrary } from '../state/library'
import AppIcon from '../components/AppIcon'
import type { MiniApp } from '../types'

type Mode = 'all' | 'free' | 'account'

export default function Library() {
  const navigate = useNavigate()
  const installed = useLibrary((s) => s.installed)
  const opens = useLibrary((s) => s.opens) ?? {}
  const [mode, setMode] = useState<Mode>('all')
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)

  const apps = useMemo(
    () => installed.map(appById).filter((a) => a !== undefined) as MiniApp[],
    [installed],
  )

  const filtered = apps.filter((a) => {
    const okMode =
      mode === 'all' ||
      (mode === 'free' && a.access === 'guest') ||
      (mode === 'account' && a.access === 'account')
    const q = query.trim().toLowerCase()
    return okMode && `${a.name} ${a.tagline} ${a.tags.join(' ')}`.toLowerCase().includes(q)
  })

  const maxOpens = Math.max(1, ...apps.map((a) => opens[a.id] ?? 0))
  const count = (m: Mode) =>
    apps.filter((a) =>
      m === 'all' ? true : m === 'free' ? a.access === 'guest' : a.access === 'account',
    ).length

  return (
    <main className="screen">
      <header className="lib-top">
        <button className="icon-btn" onClick={() => navigate('/store')} aria-label="Back to store">
          <ArrowLeft size={17} strokeWidth={1.9} />
        </button>
        <h1>My library</h1>
        <button
          className="icon-btn"
          onClick={() => {
            setSearching((v) => !v)
            if (searching) setQuery('')
          }}
          aria-label="Search library"
        >
          <Search size={17} strokeWidth={1.9} />
        </button>
      </header>

      {searching && (
        <div className="search-wrap" style={{ marginBottom: 10 }}>
          <Search size={16} strokeWidth={1.9} aria-hidden="true" />
          <input
            className="search-input"
            type="search"
            autoFocus
            placeholder="Search my library"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search my library"
          />
          {query && (
            <button className="search-clear" onClick={() => setQuery('')} aria-label="Clear search">
              <X size={15} />
            </button>
          )}
        </div>
      )}

      <div className="chips lib-seg" role="group" aria-label="Filter library">
        <button className="seg seg--blue" aria-pressed={mode === 'all'} onClick={() => setMode('all')}>
          <span className="seg-ico"><Sparkles size={13} strokeWidth={2.2} /></span>
          All <b>{count('all')}</b>
        </button>
        <button className="seg seg--orange" aria-pressed={mode === 'free'} onClick={() => setMode('free')}>
          <span className="seg-ico"><BookOpen size={13} strokeWidth={2.2} /></span>
          Free <b>{count('free')}</b>
        </button>
        <button className="seg seg--purple" aria-pressed={mode === 'account'} onClick={() => setMode('account')}>
          <span className="seg-ico"><BookOpen size={13} strokeWidth={2.2} /></span>
          Account required <b>{count('account')}</b>
        </button>
      </div>

      <section className="lib-banner">
        <div>
          <h2>Discover something new</h2>
          <p>There are {Math.max(0, catalog.length - installed.length)} apps not on your home screen yet.</p>
          <Link to="/store" className="btn btn--sm lib-banner-btn">Go to store</Link>
        </div>
        <span className="lib-banner-art" aria-hidden="true">
          <Sparkles size={44} strokeWidth={1.3} />
        </span>
      </section>

      {filtered.length === 0 && (
        <div className="empty">
          <strong>Nothing here yet</strong>
          {apps.length === 0 ? 'Install your first app from the store.' : 'Try another filter or search.'}
          <div className="cta-row" style={{ justifyContent: 'center', marginTop: 12 }}>
            <Link to="/store" className="btn btn--sm">View store</Link>
          </div>
        </div>
      )}

      {filtered.map((app) => {
        const uses = opens[app.id] ?? 0
        const pct = Math.round((uses / maxOpens) * 100)
        return (
          <button
            key={app.id}
            className="lib-card-row"
            style={{ '--c': app.accent } as React.CSSProperties}
            onClick={() => navigate(`/app/${app.id}`)}
          >
            <span className="lib-art" aria-hidden="true">
              <AppIcon name={app.icon} size={30} strokeWidth={1.6} />
            </span>
            <span className="lib-info">
              <span className="lib-cat">{categoryLabels[app.category]}</span>
              <strong>{app.name}</strong>
              <span className="lib-tag">{app.tagline}</span>
              <span className="lib-progress"><i style={{ width: `${Math.max(6, pct)}%` }} /></span>
              <span className="lib-uses">{uses === 0 ? 'Not opened yet' : `${uses} ${uses === 1 ? 'open' : 'opens'}`}</span>
            </span>
          </button>
        )
      })}

      <p className="note" style={{ marginTop: 18 }}>
        Your library is stored on this device. Opens are counted only here.
      </p>
    </main>
  )
}
