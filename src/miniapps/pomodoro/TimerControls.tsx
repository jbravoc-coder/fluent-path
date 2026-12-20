import { useEffect, useState } from 'react'
import { formatTime, usePomodoro } from './store'

export function TimerClock() {
  const state = usePomodoro()
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const refresh = () => { const current = Date.now(); setNow(current); usePomodoro.getState().tick(current) }
    refresh()
    const timer = window.setInterval(refresh, 500)
    return () => window.clearInterval(timer)
  }, [])
  return <span>{formatTime(state.deadline === null ? state.remainingMs : Math.min(state.remainingMs, state.deadline - now))}</span>
}
export function TimerControls() {
  const state = usePomodoro()
  return <div className="practice-actions"><button type="button" onClick={() => state.deadline === null ? state.start() : state.pause()}>{state.deadline === null ? 'Start' : 'Pause'}</button><button type="button" onClick={state.reset}>Reset</button></div>
}
