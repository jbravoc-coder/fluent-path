import { useState } from 'react'
import { usePomodoro } from './store'
import { TimerClock, TimerControls } from './TimerControls'
import '../practice/practice.css'

export default function Pomodoro() {
  const state = usePomodoro()
  const [focus, setFocus] = useState(String(state.focusMinutes))
  const [rest, setRest] = useState(String(state.breakMinutes))
  return <main className="practice-page"><header><p className="practice-kicker">ENGLISH PRACTICE</p><h1>Practice timer</h1><p>Build a steady learning habit with focused sessions and breaks. The timer follows you throughout FluentPath.</p></header><section className="practice-card"><div className="practice-actions"><button type="button" aria-pressed={state.phase === 'focus'} onClick={() => state.switchPhase('focus')}>Focus</button><button type="button" aria-pressed={state.phase === 'break'} onClick={() => state.switchPhase('break')}>Break</button></div><p className="timer-label">{state.phase === 'focus' ? 'Focus on your English practice' : 'Take a break'}</p><output className="timer-display" aria-label="Time remaining"><TimerClock /></output><TimerControls /><p role="status">Completed focus sessions: {state.completed}</p></section><section className="practice-card"><h2>Session lengths</h2><p>Changing the lengths resets the current session.</p><div className="practice-grid"><label>Focus minutes<input type="number" min="1" max="120" value={focus} onChange={event => setFocus(event.target.value)} /></label><label>Break minutes<input type="number" min="1" max="120" value={rest} onChange={event => setRest(event.target.value)} /></label></div><button type="button" onClick={() => { state.setDurations(Number(focus), Number(rest)); const next = usePomodoro.getState(); setFocus(String(next.focusMinutes)); setRest(String(next.breakMinutes)) }}>Save lengths</button></section></main>
}
