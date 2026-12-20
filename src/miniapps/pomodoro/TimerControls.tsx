import { useEffect, useState } from 'react'
import { formatTime, usePomodoro } from './store'
import { notifyTimerCompletion, unlockTimerSound } from './alerts'

function completeIfDue(now: number) {
  const before = usePomodoro.getState()
  if (before.deadline === null || now < before.deadline) return
  before.tick(now)
  const after = usePomodoro.getState()
  if (after.deadline === null) {
    const message = before.phase === 'focus' ? 'Focus session complete. Time for a break.' : 'Break complete. Ready to focus?'
    notifyTimerCompletion(message, before.soundEnabled, before.notificationsEnabled)
  }
}
export function TimerClock() {
  const state = usePomodoro()
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const refresh = () => { const current = Date.now(); setNow(current); completeIfDue(current) }
    refresh()
    const timer = window.setInterval(refresh, 500)
    return () => window.clearInterval(timer)
  }, [])
  return <span>{formatTime(state.deadline === null ? state.remainingMs : Math.min(state.remainingMs, state.deadline - now))}</span>
}
export function TimerControls() {
  const state = usePomodoro()
  return <div className="practice-actions"><button type="button" onClick={() => { if (state.deadline === null) { if (state.soundEnabled) unlockTimerSound(); state.start() } else if (Date.now() >= state.deadline) completeIfDue(Date.now()); else state.pause() }}>{state.deadline === null ? 'Start' : 'Pause'}</button><button type="button" onClick={state.reset}>Reset</button></div>
}
