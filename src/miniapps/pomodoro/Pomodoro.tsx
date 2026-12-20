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
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [newTask, setNewTask] = useState('')
  const addTask = useTasks(item => item.add)
  const toggleTask = useTasks(item => item.toggle)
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
  return <main className={`practice-page timer-page timer-page--${state.phase}`}>
    <div className="timer-layout">
      <header className="timer-heading"><div><p className="practice-kicker">ENGLISH PRACTICE</p><h1>Practice timer</h1></div><button type="button" className="timer-settings-link" onClick={() => { setSettingsOpen(true); document.getElementById('timer-settings')?.scrollIntoView({ behavior: 'smooth' }) }}>Settings</button></header>
      <section className="timer-hero" aria-label="Practice timer">
        <div className="timer-phases" aria-label="Session type"><button type="button" aria-pressed={state.phase === 'focus'} onClick={() => state.switchPhase('focus')}>Focus</button><button type="button" aria-pressed={state.phase === 'break'} onClick={() => state.switchPhase('break')}>Short break</button><button type="button" aria-pressed={state.phase === 'longBreak'} onClick={() => state.switchPhase('longBreak')}>Long break</button></div>
        <output className="timer-display" aria-label="Time remaining"><TimerClock /></output>
        <TimerControls />
      </section>
      <div className="timer-status"><span>#{state.completed + 1}</span><p>{state.phase === 'focus' ? 'Time to focus!' : state.phase === 'longBreak' ? 'Enjoy a longer break' : 'Time for a short break'}</p>{state.sessionStarted && <small>Current session: {state.sessionTaskTitle ?? 'No task selected'}</small>}</div>
      <section className="timer-tasks" aria-labelledby="timer-tasks-title"><div className="timer-section-heading"><h2 id="timer-tasks-title">Practice tasks</h2><Link to="/app/tasks">Manage tasks</Link></div>
        {tasks.length > 0 && <ul className="timer-task-list">{tasks.map(task => <li key={task.id} className={task.done ? 'timer-task--done' : ''}><label><input type="checkbox" checked={task.done} onChange={() => toggleTask(task.id)} /><span>{task.text}</span></label><span className="timer-task-count">{state.history.filter(item => item.taskId === task.id).length} / {task.estimatedSessions ?? 1}</span><button type="button" disabled={task.done || state.sessionStarted || state.deadline !== null} aria-pressed={selected === task.id} onClick={() => state.selectTask(selected === task.id ? null : task.id)}>{selected === task.id ? 'Selected' : 'Select'}</button></li>)}</ul>}
        {(state.sessionStarted || state.deadline !== null) && <p className="timer-task-note">Finish or reset the current session to change tasks.</p>}
        <form className="timer-add-task" onSubmit={event => { event.preventDefault(); if (newTask.trim()) { addTask(newTask); setNewTask('') } }}><label className="sr-only" htmlFor="timer-new-task">New practice task</label><input id="timer-new-task" maxLength={240} value={newTask} onChange={event => setNewTask(event.target.value)} placeholder="Add a practice task" /><button type="submit" disabled={!newTask.trim()}>Add task</button></form>
      </section>
      <details className="timer-details"><summary>Practice progress</summary>
    <section className="practice-card"><h2>Practice progress</h2><p>Today: <strong>{todaysSessions.length}</strong> {todaysSessions.length === 1 ? 'focus session' : 'focus sessions'} · <strong>{todayMinutes}</strong> {todayMinutes === 1 ? 'minute' : 'minutes'}</p><p>Only completed focus sessions are recorded. Earlier totals may include sessions completed before history was available.</p>{state.history.length > 0 && <><h3>Recent sessions</h3><ul className="practice-history">{state.history.slice(-10).reverse().map(item => <li key={item.id}>{new Date(item.completedAt).toLocaleString()} · {item.durationMinutes} min · {item.taskTitle ?? 'No task selected'}</li>)}</ul></>}</section>
      </details>
      <details className="timer-details" id="timer-settings" open={settingsOpen} onToggle={event => setSettingsOpen(event.currentTarget.open)}><summary>Timer settings</summary>
    <section className="practice-card"><h2>Session lengths</h2><p>Changing the lengths resets the current session.</p><div className="practice-grid"><label>Focus minutes<input type="number" min="1" max="120" value={focus} onChange={event => setFocus(event.target.value)} /></label><label>Short break minutes<input type="number" min="1" max="120" value={rest} onChange={event => setRest(event.target.value)} /></label><label>Long break minutes<input type="number" min="1" max="120" value={longBreak} onChange={event => setLongBreak(event.target.value)} /></label><label>Focus sessions before long break<input type="number" min="1" max="20" value={interval} onChange={event => setInterval(event.target.value)} /></label></div><button type="button" onClick={() => { state.setDurations(Number(focus), Number(rest), Number(longBreak), Number(interval)); const next = usePomodoro.getState(); setFocus(String(next.focusMinutes)); setRest(String(next.breakMinutes)); setLongBreak(String(next.longBreakMinutes)); setInterval(String(next.longBreakInterval)) }}>Save lengths</button></section>
    <section className="practice-card"><h2>Alerts</h2><label className="practice-check"><input type="checkbox" checked={state.soundEnabled} onChange={event => { if (event.target.checked) unlockTimerSound(); state.setSoundEnabled(event.target.checked) }} />Play a sound when a session ends</label><p>Sound and notifications work while FluentPath is open. Browsers may require a user gesture before playing sound.</p>{state.notificationsEnabled ? <button type="button" onClick={() => { state.setNotificationsEnabled(false); setNotificationStatus('Notifications disabled in FluentPath.') }}>Disable browser notifications</button> : <button type="button" onClick={() => void requestNotifications()}>Enable browser notifications</button>}<p role="status">{notificationStatus}</p></section>
      </details>
    </div>
  </main>
}
