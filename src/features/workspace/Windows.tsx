import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { Maximize2, Minimize2, Minus, X, Grip } from 'lucide-react'
import { appById } from '../../data/catalog'
import AppIcon from '../../components/AppIcon'
import ShareSheet from '../../components/ShareSheet'
import { appUrl, shareApp } from '../../lib/share'
import { useLibrary } from '../../state/library'
import { ReactMiniApp } from '../../miniapps/registry'
import { useWorkspace, type WorkspaceWindow } from './store'

function ActivityWindow({ item }: { item: WorkspaceWindow }) {
  const app = appById(item.id)!
  const focus = useWorkspace(state => state.focus)
  const minimize = useWorkspace(state => state.minimize)
  const close = useWorkspace(state => state.close)
  const maximize = useWorkspace(state => state.maximize)
  const move = useWorkspace(state => state.move)
  const resize = useWorkspace(state => state.resize)
  const startup = useLibrary(state => state.startupApp)
  const setStartup = useLibrary(state => state.setStartupApp)
  const [share, setShare] = useState(false)
  const drag = useRef<{ pointer: number; x: number; y: number; left: number; top: number; width: number; height: number; mode: 'move' | 'resize' } | null>(null)
  const begin = (event: PointerEvent<HTMLElement>, mode: 'move' | 'resize') => {
    if (item.maximized || event.button !== 0) return
    event.preventDefault()
    focus(item.id)
    drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, left: item.x, top: item.y, width: item.width, height: item.height, mode }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const update = (event: PointerEvent<HTMLElement>) => {
    const active = drag.current
    if (!active || active.pointer !== event.pointerId) return
    const dx = event.clientX - active.x, dy = event.clientY - active.y
    if (active.mode === 'move') move(item.id, active.left + dx, active.top + dy)
    else resize(item.id, active.width + dx, active.height + dy)
  }
  const stop = () => { drag.current = null }
  const style = item.maximized ? { left: 0, top: 0, width: '100%', height: '100%', zIndex: item.z } : { left: item.x, top: item.y, width: item.width, height: item.height, zIndex: item.z }
  return <section className="activity-window" aria-label={`${app.name} window`} style={{ ...style, display: item.minimized ? 'none' : undefined }} onPointerDown={() => focus(item.id)}>
    <header className="activity-window-bar" onPointerDown={event => { if (!(event.target as HTMLElement).closest('button')) begin(event, 'move') }} onPointerMove={update} onPointerUp={stop} onPointerCancel={stop}>
      <span className="activity-window-title" role="button" tabIndex={0} aria-label={`Move ${app.name}. Use arrow keys.`} onKeyDown={event => { const delta: Record<string, [number, number]> = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }; if (delta[event.key] && !item.maximized) { event.preventDefault(); move(item.id, item.x + delta[event.key][0], item.y + delta[event.key][1]) } }}><AppIcon name={app.icon} size={17} /><strong>{app.name}</strong></span>
      <div className="activity-window-actions">
        <button type="button" title={startup === item.id ? 'Remove startup activity' : 'Set as startup activity'} aria-label={startup === item.id ? `Remove ${app.name} as startup activity` : `Set ${app.name} as startup activity`} aria-pressed={startup === item.id} onClick={() => setStartup(startup === item.id ? null : item.id)}>⌂</button>
        <button type="button" title="Share" aria-label={`Share ${app.name}`} onClick={async () => { if (await shareApp(appUrl(item.id), app.name) === 'manual') setShare(true) }}>↗</button>
        <button type="button" title="Minimize" aria-label={`Minimize ${app.name}`} onClick={() => minimize(item.id)}><Minus size={16} /></button>
        <button type="button" title={item.maximized ? 'Restore size' : 'Maximize'} aria-label={`${item.maximized ? 'Restore' : 'Maximize'} ${app.name}`} onClick={() => maximize(item.id)}>{item.maximized ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</button>
        <button type="button" title="Close" aria-label={`Close ${app.name}`} onClick={() => close(item.id)}><X size={17} /></button>
      </div>
    </header>
    <div className="activity-window-body"><ReactMiniApp id={item.id} /></div>
    {!item.maximized && <button type="button" className="activity-window-resize" aria-label={`Resize ${app.name}. Use arrow keys.`} onPointerDown={event => begin(event, 'resize')} onPointerMove={update} onPointerUp={stop} onPointerCancel={stop} onKeyDown={event => { const delta: Record<string, [number, number]> = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }; if (delta[event.key]) { event.preventDefault(); resize(item.id, item.width + delta[event.key][0], item.height + delta[event.key][1]) } }}><Grip size={14} /></button>}
    {share && <ShareSheet url={appUrl(item.id)} title={app.name} onClose={() => setShare(false)} />}
  </section>
}
export default function Windows() {
  const windows = useWorkspace(state => state.windows)
  const fit = useWorkspace(state => state.fit)
  const { pathname } = useLocation()
  useEffect(() => { window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit) }, [fit])
  const visible = pathname === '/' || pathname === '/home'
  return <div className="window-layer" style={{ visibility: visible ? 'visible' : 'hidden' }} aria-hidden={!visible}>{windows.map(item => <ActivityWindow key={item.id} item={item} />)}</div>
}
