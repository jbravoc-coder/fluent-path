import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { isRestoring } from '../../features/backup/restore-lock'

type Phase = 'focus' | 'break'
type TimerState = {
  phase: Phase
  focusMinutes: number
  breakMinutes: number
  remainingMs: number
  deadline: number | null
  completed: number
  start: (now?: number) => void
  pause: (now?: number) => void
  reset: () => void
  switchPhase: (phase: Phase) => void
  setDurations: (focus: number, rest: number) => void
  tick: (now?: number) => void
}
const duration = (phase: Phase, focus: number, rest: number) => (phase === 'focus' ? focus : rest) * 60_000
const clamp = (value: number, fallback: number) => Number.isFinite(value) ? Math.min(120, Math.max(1, Math.round(value))) : fallback

export const usePomodoro = create<TimerState>()(persist((set, get) => ({
  phase: 'focus', focusMinutes: 25, breakMinutes: 5, remainingMs: 25 * 60_000, deadline: null, completed: 0,
  start: (now = Date.now()) => { if (isRestoring()) return; const state = get(); if (state.deadline === null) set({ deadline: now + state.remainingMs }) },
  pause: (now = Date.now()) => { if (isRestoring()) return; const state = get(); if (state.deadline !== null) { if (now >= state.deadline) state.tick(now); else set({ remainingMs: state.deadline - now, deadline: null }) } },
  reset: () => { if (isRestoring()) return; const state = get(); set({ deadline: null, remainingMs: duration(state.phase, state.focusMinutes, state.breakMinutes) }) },
  switchPhase: phase => { if (isRestoring()) return; const state = get(); set({ phase, deadline: null, remainingMs: duration(phase, state.focusMinutes, state.breakMinutes) }) },
  setDurations: (focus, rest) => { if (isRestoring()) return; const state = get(); const focusMinutes = clamp(focus, state.focusMinutes), breakMinutes = clamp(rest, state.breakMinutes); set({ focusMinutes, breakMinutes, deadline: null, remainingMs: duration(state.phase, focusMinutes, breakMinutes) }) },
  tick: (now = Date.now()) => { if (isRestoring()) return; const state = get(); if (state.deadline === null || now < state.deadline) return; const phase = state.phase === 'focus' ? 'break' : 'focus'; set({ phase, deadline: null, remainingMs: duration(phase, state.focusMinutes, state.breakMinutes), completed: state.completed + (state.phase === 'focus' ? 1 : 0) }) },
}), { name: 'fluentpath.pomodoro.v1', partialize: ({ phase, focusMinutes, breakMinutes, remainingMs, deadline, completed }) => ({ phase, focusMinutes, breakMinutes, remainingMs, deadline, completed }) }))

export function formatTime(ms: number) {
  const seconds = Math.ceil(Math.max(0, ms) / 1000)
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
