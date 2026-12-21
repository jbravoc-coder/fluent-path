import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ListChecks, Settings, Timer, X, LayoutGrid } from 'lucide-react'
import { TimerClock, TimerControls } from '../miniapps/pomodoro/TimerControls'
import { usePomodoro } from '../miniapps/pomodoro/store'
import { useTasks } from '../miniapps/tasks/store'
import '../miniapps/practice/practice.css'
import { catalog } from '../data/catalog'
import { useWorkspace } from '../features/workspace/store'
import AppIcon from './AppIcon'

export default function WorkspaceBar() {
  const [panel, setPanel] = useState<'timer' | 'tasks' | 'apps' | null>(null)
  const [now, setNow] = useState(() => new Date())
  const [newTask, setNewTask] = useState('')
  const root = useRef<HTMLElement>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const windows = useWorkspace(state => state.windows)
  const openActivity = useWorkspace(state => state.open)
  const minimizeAll = useWorkspace(state => state.minimizeAll)
  const phase = usePomodoro(state => state.phase)
  const tasks = useTasks(state => state.tasks)
  const add = useTasks(state => state.add)
  const toggle = useTasks(state => state.toggle)
  const pending = tasks.filter(task => !task.done)

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(interval)
  }, [])
  useEffect(() => { setPanel(null) }, [location.pathname])
  useEffect(() => {
    if (!panel) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setPanel(null) }
    const onPointer = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setPanel(null) }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onPointer) }
  }, [panel])

  return <header ref={root} className="workspace" aria-label="Workspace controls">
    {panel && <section id="workspace-panel" className={`workspace-panel workspace-panel--${panel}`} aria-label={panel === 'timer' ? 'Practice timer' : panel === 'tasks' ? 'Practice tasks' : 'Activities'}>
      <header><h2>{panel === 'timer' ? 'Practice timer' : panel === 'tasks' ? 'Practice tasks' : 'Activities'}</h2><button className="workspace-close" onClick={() => setPanel(null)} aria-label="Close panel"><X size={18} /></button></header>
      {panel === 'timer' ? <>
        <p>{phase === 'focus' ? 'Focus' : phase === 'longBreak' ? 'Long break' : 'Short break'}</p>
        <strong className="workspace-timer-readout"><TimerClock /></strong>
        <TimerControls />
        <Link to="/app/pomodoro" onClick={() => setPanel(null)}>Open timer and settings</Link>
      </> : panel === 'tasks' ? <>
        <form onSubmit={event => { event.preventDefault(); if (newTask.trim()) { add(newTask); setNewTask('') } }}>
          <label className="workspace-sr-only" htmlFor="workspace-task">New task</label>
          <input id="workspace-task" value={newTask} onChange={event => setNewTask(event.target.value)} placeholder="Add a practice task" />
          <button type="submit" disabled={!newTask.trim()}>Add</button>
        </form>
        {pending.length ? <ul>{pending.map(task => <li key={task.id}><label><input type="checkbox" checked={task.done} onChange={() => toggle(task.id)} /><span>{task.text}</span></label></li>)}</ul> : <p>No pending tasks.</p>}
        <Link to="/app/tasks" onClick={() => setPanel(null)}>Open all tasks</Link>
      </> : <div className="workspace-apps">{catalog.map(app => { const active = windows.find(item => item.id === app.id); return <button type="button" key={app.id} onClick={() => { openActivity(app.id); setPanel(null); if (location.pathname !== '/home') navigate('/home') }}><AppIcon name={app.icon} size={18} /><span>{app.name}</span>{active && <small>{active.minimized ? 'Minimized' : 'Open'}</small>}</button> })}</div>}
    </section>}
    <nav className="workspace-bar" aria-label="Workspace">
      <NavLink className="workspace-brand" to="/home" aria-label="FluentPath home" title="Show home" onClick={minimizeAll}><img src="/icon.svg" alt="" width="24" height="24" /><strong>FluentPath</strong></NavLink>
      <button type="button" aria-expanded={panel === 'apps'} aria-controls="workspace-panel" onClick={() => setPanel(panel === 'apps' ? null : 'apps')}><LayoutGrid size={19} /><span>Activities</span></button>
      <span className="workspace-spacer" aria-hidden="true" />
      <button type="button" aria-expanded={panel === 'tasks'} aria-controls="workspace-panel" onClick={() => setPanel(panel === 'tasks' ? null : 'tasks')}><ListChecks size={19} /><span>Tasks{pending.length > 0 ? ` (${pending.length})` : ''}</span></button>
      <button type="button" aria-label="Practice timer" aria-expanded={panel === 'timer'} aria-controls="workspace-panel" onClick={() => setPanel(panel === 'timer' ? null : 'timer')}><Timer size={19} /><span><TimerClock /></span></button>
      <NavLink to="/profile" aria-label="Settings" title="Settings"><Settings size={19} /><span>Settings</span></NavLink>
      <time className="workspace-clock" dateTime={now.toISOString()}><span className="workspace-date">{now.toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })}</span><span>{now.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}</span></time>
    </nav>
  </header>
}
