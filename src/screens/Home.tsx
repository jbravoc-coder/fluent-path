import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Image as ImageIcon, Moon, Plus, ShoppingBag, Sun, Upload, User, X } from 'lucide-react'
import { appById } from '../data/catalog'
import { useLibrary } from '../state/library'
import { useSession } from '../state/auth'
import AppIcon from '../components/AppIcon'
import Brand from '../components/Brand'

const PRESETS: Record<string, string> = {
  noche: 'linear-gradient(165deg,#0b192c 0%,#12314a 55%,#16455f 100%)',
  dia: 'linear-gradient(165deg,#2bb3f0 0%,#1fc3b2 60%,#16b09b 100%)',
  bosque: 'linear-gradient(165deg,#0f2f26 0%,#12352a 55%,#0b192c 100%)',
  brasa: 'linear-gradient(165deg,#2b1420 0%,#4a2230 55%,#0b192c 100%)',
  arena: 'linear-gradient(165deg,#3b2f2a 0%,#5c4a3f 55%,#241d1a 100%)',
}

interface Wallpaper {
  type: 'preset' | 'image'
  value: string
}

const LS = 'mini.wallpaper'

function loadWallpaper(): Wallpaper {
  try {
    const raw = JSON.parse(localStorage.getItem(LS) || 'null')
    if (raw && (raw.type === 'preset' || raw.type === 'image') && raw.value) return raw
  } catch {}
  return { type: 'preset', value: 'noche' }
}

export default function Home() {
  const navigate = useNavigate()
  const installed = useLibrary((s) => s.installed)
  const { user, guest, signedIn } = useSession()
  const [wallpaper, setWallpaper] = useState<Wallpaper>(loadWallpaper)
  const [sheet, setSheet] = useState(false)
  const [now, setNow] = useState(new Date())
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30000)
    return () => window.clearInterval(t)
  }, [])

  useEffect(() => {
    try { localStorage.setItem(LS, JSON.stringify(wallpaper)) } catch {}
  }, [wallpaper])

  const apps = installed.map(appById).filter((a) => a !== undefined)
  const free = apps.filter((a) => a.access === 'guest').length
  const hour = now.getHours()
  const night = hour < 6 || hour >= 19
  const greeting = hour < 6 ? 'Good evening' : hour < 13 ? 'Good morning' : hour < 20 ? 'Good afternoon' : 'Good evening'
  const first = signedIn ? user!.name.split(' ')[0] : guest ? 'guest' : ''
  const initials = user?.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const background =
    wallpaper.type === 'image'
      ? `center/cover no-repeat url(${wallpaper.value})`
      : PRESETS[wallpaper.value] ?? PRESETS.noche

  function uploadWallpaper(file: File) {
    if (!file || !file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const max = 1600
        const ratio = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
        const c = document.createElement('canvas')
        c.width = Math.round(img.naturalWidth * ratio)
        c.height = Math.round(img.naturalHeight * ratio)
        c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height)
        setWallpaper({ type: 'image', value: c.toDataURL('image/jpeg', 0.85) })
        setSheet(false)
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  }

  return (
    <main className="os" style={{ background }}>
      <div className="os-scrim" aria-hidden="true" />

      <header className="os-top">
        <Brand variant="light" />
        <div className="os-clock">
          <b>{now.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}</b>
          <span>{now.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        </div>
        <div className="os-actions">
          <button className="os-icon-btn" onClick={() => setSheet(true)} aria-label="Change background">
            <ImageIcon size={17} strokeWidth={1.8} aria-hidden="true" />
          </button>
          <Link to="/profile" className="os-avatar" aria-label="Profile">
            {initials ?? (signedIn ? 'M' : <User size={18} strokeWidth={1.8} />)}
          </Link>
        </div>
      </header>

      <section className="os-greet">
        <h1>
          {greeting}
          {first ? `, ${first}` : ''}
          <span className="os-weather" aria-hidden="true">
            {night ? <Moon size={18} strokeWidth={1.9} /> : <Sun size={18} strokeWidth={1.9} />}
          </span>
        </h1>
        <p>
          {apps.length} {apps.length === 1 ? 'app' : 'apps'} on your home screen
          {free > 0 ? ` · ${free} ${free === 1 ? 'free' : 'free'}` : ''}
        </p>
        {!signedIn && (
          <p className="os-session">
            {guest ? 'Guest' : 'Signed out'} · <Link to="/login">{guest ? 'Create account' : 'Sign in'}</Link>
          </p>
        )}
      </section>

      <div className="os-grid">
        {apps.map((app) => (
          <button
            key={app.id}
            className="os-tile"
            style={{ '--tile-accent': app.accent } as React.CSSProperties}
            onClick={() => navigate(`/app/${app.id}`)}
          >
            <span className="os-icon" aria-hidden="true">
              <AppIcon name={app.icon} size={30} />
            </span>
            <span className="os-label">{app.name}</span>
          </button>
        ))}

        <Link to="/store" className="os-tile">
          <span className="os-icon os-icon--store" aria-hidden="true">
            <ShoppingBag size={28} strokeWidth={1.7} />
          </span>
          <span className="os-label">Store</span>
        </Link>

        <Link to="/store" className="os-tile">
          <span className="os-icon os-icon--dashed" aria-hidden="true">
            <Plus size={26} strokeWidth={1.7} />
          </span>
          <span className="os-label">Add</span>
        </Link>
      </div>

      {sheet && (
        <div className="sheet-overlay" role="dialog" aria-modal="true" aria-label="Choose background" onClick={() => setSheet(false)}>
          <div className="wall-modal" onClick={(e) => e.stopPropagation()}>
            <div className="share-head">
              <div>
                <p className="share-eyebrow">Customize</p>
                <h3>Background</h3>
              </div>
              <button className="icon-btn" onClick={() => setSheet(false)} aria-label="Close">
                <X size={17} />
              </button>
            </div>

            <div className="wall-presets">
              {Object.entries(PRESETS).map(([key, value]) => (
                <button
                  key={key}
                  className="wall-swatch"
                  style={{ background: value }}
                  aria-label={`Background ${{ noche: 'night', dia: 'day', bosque: 'forest', brasa: 'ember', arena: 'sand' }[key] || key}`}
                  aria-pressed={wallpaper.type === 'preset' && wallpaper.value === key}
                  onClick={() => setWallpaper({ type: 'preset', value: key })}
                />
              ))}
            </div>

            <div className="row" style={{ marginTop: 14 }}>
              <button className="btn btn--sm" onClick={() => fileRef.current?.click()}>
                <Upload size={15} strokeWidth={1.8} aria-hidden="true" /> Upload image
              </button>
              <span className="note">Saved on this device.</span>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) uploadWallpaper(f)
                e.target.value = ''
              }}
            />
          </div>
        </div>
      )}
    </main>
  )
}
