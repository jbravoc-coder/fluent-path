import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Image as ImageIcon, Moon, Sun, Upload, User, X } from 'lucide-react'
import { catalog } from '../data/catalog'
import { useSession } from '../state/auth'
import AppIcon from '../components/AppIcon'
import Brand from '../components/Brand'
import { useWorkspace } from '../features/workspace/store'

const ILLUSTRATIONS = [
  { id: 'mountain-morning', name: 'Mountain Morning', image: '/wallpapers/mountain-morning.svg', position: 'right center' },
  { id: 'sunset-valley', name: 'Sunset Valley', image: '/wallpapers/sunset-valley.svg', position: 'center center' },
  { id: 'moonlit-hills', name: 'Moonlit Hills', image: '/wallpapers/moonlit-hills.svg', position: 'right center' },
  { id: 'forest-night', name: 'Forest Night', image: '/wallpapers/forest-night.svg', position: 'right center' },
  { id: 'reading-light', name: 'Reading Light', image: '/wallpapers/reading-light.svg', position: 'right center' },
]
const PRESETS: Record<string, string> = {
  noche: 'var(--wallpaper-night)',
  dia: 'var(--wallpaper-day)',
  bosque: 'var(--wallpaper-forest)',
  brasa: 'var(--wallpaper-ember)',
  arena: 'var(--wallpaper-sand)',
}
const PRESET_NAMES: Record<string, string> = { noche: 'Night', dia: 'Day', bosque: 'Forest', brasa: 'Ember', arena: 'Sand' }

function HomeCardArt({ activity }: { activity: string }) {
  return <svg className="home-card-art" viewBox="0 0 140 90" aria-hidden="true" focusable="false">
    {activity === 'speed-reader' && <><circle cx="112" cy="5" r="56" fill="currentColor" /><circle cx="78" cy="16" r="28" fill="none" stroke="currentColor" strokeWidth="2" /></>}
    {activity === 'dictation' && <><circle cx="112" cy="12" r="48" fill="currentColor" /><rect x="66" y="9" width="43" height="43" rx="12" fill="none" stroke="currentColor" strokeWidth="2" transform="rotate(18 87 30)" /></>}
    {activity === 'sentence-practice' && <><rect x="79" y="-27" width="86" height="86" rx="24" fill="currentColor" transform="rotate(22 122 16)" /><circle cx="70" cy="20" r="18" fill="none" stroke="currentColor" strokeWidth="2" /></>}
    {activity === 'translator' && <><circle cx="126" cy="-2" r="57" fill="currentColor" /><rect x="63" y="4" width="36" height="36" rx="10" fill="none" stroke="currentColor" strokeWidth="2" /></>}
    {activity === 'tasks' && <><rect x="84" y="-30" width="90" height="90" rx="26" fill="currentColor" transform="rotate(-15 129 15)" /><rect x="59" y="17" width="25" height="25" rx="7" fill="none" stroke="currentColor" strokeWidth="2" /></>}
  </svg>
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
  const openActivity = useWorkspace(state => state.open)
  const { user, guest, signedIn } = useSession()
  const [wallpaper, setWallpaper] = useState<Wallpaper>(loadWallpaper)
  const [sheet, setSheet] = useState(false)
  const [now, setNow] = useState(new Date())
  const fileRef = useRef<HTMLInputElement>(null)
  const modalRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!sheet) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setSheet(false); return }
      if (event.key !== 'Tab' || !modalRef.current) return
      const controls = Array.from(modalRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]):not([hidden])'))
      if (!controls.length) return
      if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls[controls.length - 1].focus() }
      else if (!event.shiftKey && document.activeElement === controls[controls.length - 1]) { event.preventDefault(); controls[0].focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => { document.removeEventListener('keydown', onKeyDown); previous?.focus() }
  }, [sheet])

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30000)
    return () => window.clearInterval(t)
  }, [])

  useEffect(() => {
    try { localStorage.setItem(LS, JSON.stringify(wallpaper)) } catch {}
  }, [wallpaper])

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

  const illustration = wallpaper.type === 'preset' ? ILLUSTRATIONS.find(item => item.id === wallpaper.value) : undefined
  const background = wallpaper.type === 'image'
    ? `center/cover no-repeat url(${wallpaper.value})`
    : illustration ? `${illustration.position}/cover no-repeat url(${illustration.image})`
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
    <main className={`os${illustration ? ' os--illustrated' : ''}`} style={{ background, ...(illustration ? { backgroundPosition: illustration.position } : {}) }}>
      <div className="os-scrim" aria-hidden="true" />

      <div className="home-shell">
      <header className="os-top">
        <Brand />
        <div className="os-clock">
          <b>{now.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}</b>
          <span>{now.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        </div>
        <div className="os-actions">
          <button className="os-icon-btn" onClick={() => setSheet(true)} aria-label="Change background">
            <ImageIcon size={17} strokeWidth={1.8} aria-hidden="true" />
          </button>
          <Link to="/profile" className="os-avatar" aria-label="Settings">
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
        <p>Choose an activity to practice English.</p>
        {!signedIn && (
          <p className="os-session">
            {guest ? 'Guest' : 'Signed out'} · <Link to="/login">{guest ? 'Create account' : 'Sign in'}</Link>
          </p>
        )}
      </section>

      {[
        { title: 'Practice', description: '', ids: ['speed-reader', 'dictation', 'sentence-practice'] },
        { title: 'Tools', description: '', ids: ['translator', 'tasks'] },
      ].map(group => <section className={`home-group home-group--${group.title.toLowerCase()}`} key={group.title} aria-labelledby={`home-${group.title.toLowerCase()}`}>
        <div className="home-group-heading"><h2 id={`home-${group.title.toLowerCase()}`}>{group.title}</h2></div>
        <div className="home-activities">{group.ids.map(id => catalog.find(app => app.id === id)).filter((app): app is NonNullable<typeof app> => Boolean(app)).map(app => <button type="button" key={app.id} className="home-activity" onClick={() => openActivity(app.id)}><HomeCardArt activity={app.id} /><span className="home-activity-icon" style={{ '--tile-accent': app.accent } as React.CSSProperties}><AppIcon name={app.icon} size={24} /></span><span><strong>{app.name}</strong><small>{app.tagline}</small></span></button>)}</div>
      </section>)}

      </div>

      {sheet && (
        <div className="sheet-overlay" role="dialog" aria-modal="true" aria-label="Choose background" onClick={() => setSheet(false)}>
          <div ref={modalRef} className="wall-modal" onClick={(e) => e.stopPropagation()}>
            <div className="share-head">
              <div>
                <p className="share-eyebrow">Customize</p>
                <h3>Background</h3>
              </div>
              <button ref={closeRef} className="icon-btn" onClick={() => setSheet(false)} aria-label="Close">
                <X size={17} />
              </button>
            </div>

            <p className="wall-section-title">Illustrated backgrounds</p>
            <div className="wall-presets wall-presets--illustrated">
              {ILLUSTRATIONS.map(item => (
                <button key={item.id} type="button" className="wall-choice" aria-label={`Background ${item.name}`} aria-pressed={wallpaper.type === 'preset' && wallpaper.value === item.id} onClick={() => setWallpaper({ type: 'preset', value: item.id })}>
                  <span className="wall-preview" style={{ backgroundImage: `url(${item.image})`, backgroundPosition: item.position }} aria-hidden="true" />
                  <span>{item.name}</span>
                </button>
              ))}
            </div>
            <p className="wall-section-title">Color backgrounds</p>
            <div className="wall-presets wall-presets--colors">
              {Object.entries(PRESETS).map(([key, value]) => (
                <button key={key} type="button" className="wall-choice" aria-label={`Background ${PRESET_NAMES[key]}`} aria-pressed={wallpaper.type === 'preset' && wallpaper.value === key} onClick={() => setWallpaper({ type: 'preset', value: key })}>
                  <span className="wall-preview" style={{ background: value }} aria-hidden="true" />
                  <span>{PRESET_NAMES[key]}</span>
                </button>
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
