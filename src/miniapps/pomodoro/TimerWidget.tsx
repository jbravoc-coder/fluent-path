import { Link, useLocation } from 'react-router-dom'
import { useState } from 'react'
import { TimerClock, TimerControls } from './TimerControls'
import { usePomodoro } from './store'
import '../practice/practice.css'

export default function TimerWidget() {
  const [open, setOpen] = useState(false)
  const phase = usePomodoro(state => state.phase)
  const location = useLocation()
  if (location.pathname === '/app/pomodoro') return null
  return <aside className="timer-widget" aria-label="Practice timer"><button className="timer-widget-toggle" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{phase === 'focus' ? 'Focus' : phase === 'longBreak' ? 'Long break' : 'Break'} · <TimerClock /></button>{open && <div className="timer-widget-panel"><TimerControls /><Link to="/app/pomodoro" onClick={() => setOpen(false)}>Timer settings</Link></div>}</aside>
}
