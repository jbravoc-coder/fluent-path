import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTasks } from '../tasks/store'
import { unlockTimerSound } from './alerts'
import { usePomodoro } from './store'
import { TimerClock, TimerControls } from './TimerControls'
import '../practice/practice.css'

export default function Pomodoro() {
  const state = usePomodoro()
  const tasks = useTasks(item => item.tasks)
  const [focus, setFocus] = useState(String(state.focusMinutes))
  const [rest, setRest] = useState(String(state.breakMinutes))
  const [longBreak, setLongBreak] = useState(String(state.longBreakMinutes))
  const [interval, setInterval] = useState(String(state.longBreakInterval))
  const [notificationStatus, setNotificationStatus] = useState('')
  const eligible = tasks.filter(task => !task.done)
  const selected = eligible.some(task => task.id === state.selectedTaskId) ? state.selectedTaskId! : ''
  const today = new Date().toDateString()
  const todaysSessions = state.history.filter(item => new Date(item.completedAt).toDateString() === today)
  const todayMinutes = todaysSessions.reduce((total, item) => total + item.durationMinutes, 0)
  const requestNotifications = async () => {
    if (typeof Notification === 'undefined') { setNotificationStatus('Browser notifications are not available on this device.'); return }
    try {
      const permission = await Notification.requestPermission()
      state.setNotificationsEnabled(permission === 'granted')
      setNotificationStatus(permission === 'granted' ? 'Notifications enabled when this tab is in the background.' : 'Notifications are not enabled in this browser.')
    } catch { setNotificationStatus('Could not enable browser notifications.') }
  }
  return <main className="practice-page">
    <header><p className="practice-kicker">ENGLISH PRACTICE</p><h1>Practice timer</h1><p>Focus on a learning task, take breaks, and follow your progress across FluentPath.</p></header>
    <section className="practice-card">
      <div className="practice-actions"><button type="button" aria-pressed={state.phase === 'focus'} onClick={() => state.switchPhase('focus')}>Focus</button><button type="button" aria-pressed={state.phase === 'break'} onClick={() => state.switchPhase('break')}>Short break</button><button type="button" aria-pressed={state.phase === 'longBreak'} onClick={() => state.switchPhase('longBreak')}>Long break</button></div>
      <p className="timer-label">{state.phase === 'focus' ? 'Focus on your English practice' : state.phase === 'longBreak' ? 'Take a longer break' : 'Take a short break'}</p>
      <output className="timer-display" aria-label="Time remaining"><TimerClock /></output>
      <label htmlFor="timer-task">Practice task</label><select id="timer-task" value={selected} disabled={state.sessionStarted || state.deadline !== null} onChange={event => state.selectTask(event.target.value || null)}><option value="">No task selected</option>{eligible.map(task => <option key={task.id} value={task.id}>{task.text}</option>)}</select>
      {state.sessionStarted && <p>Current session: {state.sessionTaskTitle ?? 'No task selected'}. Finish or reset to change tasks.</p>}
      {!eligible.length && <p><Link to="/app/tasks">Add a practice task</Link> to connect it to a session.</p>}
      <TimerControls /><p role="status">Completed focus sessions: {state.completed}</p>
    </section>
    <section className="practice-card"><h2>Practice progress</h2><p>Today: <strong>{todaysSessions.length}</strong> {todaysSessions.length === 1 ? 'focus session' : 'focus sessions'} · <strong>{todayMinutes}</strong> {todayMinutes === 1 ? 'minute' : 'minutes'}</p><p>Only completed focus sessions are recorded. Earlier totals may include sessions completed before history was available.</p>{state.history.length > 0 && <><h3>Recent sessions</h3><ul className="practice-history">{state.history.slice(-10).reverse().map(item => <li key={item.id}>{new Date(item.completedAt).toLocaleString()} · {item.durationMinutes} min · {item.taskTitle ?? 'No task selected'}</li>)}</ul></>}</section>
    <section className="practice-card"><h2>Session lengths</h2><p>Changing the lengths resets the current session.</p><div className="practice-grid"><label>Focus minutes<input type="number" min="1" max="120" value={focus} onChange={event => setFocus(event.target.value)} /></label><label>Short break minutes<input type="number" min="1" max="120" value={rest} onChange={event => setRest(event.target.value)} /></label><label>Long break minutes<input type="number" min="1" max="120" value={longBreak} onChange={event => setLongBreak(event.target.value)} /></label><label>Focus sessions before long break<input type="number" min="1" max="20" value={interval} onChange={event => setInterval(event.target.value)} /></label></div><button type="button" onClick={() => { state.setDurations(Number(focus), Number(rest), Number(longBreak), Number(interval)); const next = usePomodoro.getState(); setFocus(String(next.focusMinutes)); setRest(String(next.breakMinutes)); setLongBreak(String(next.longBreakMinutes)); setInterval(String(next.longBreakInterval)) }}>Save lengths</button></section>
    <section className="practice-card"><h2>Alerts</h2><label className="practice-check"><input type="checkbox" checked={state.soundEnabled} onChange={event => { if (event.target.checked) unlockTimerSound(); state.setSoundEnabled(event.target.checked) }} />Play a sound when a session ends</label><p>Sound and notifications work while FluentPath is open. Browsers may require a user gesture before playing sound.</p>{state.notificationsEnabled ? <button type="button" onClick={() => { state.setNotificationsEnabled(false); setNotificationStatus('Notifications disabled in FluentPath.') }}>Disable browser notifications</button> : <button type="button" onClick={() => void requestNotifications()}>Enable browser notifications</button>}<p role="status">{notificationStatus}</p></section>
  </main>
}
