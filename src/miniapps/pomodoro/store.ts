import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { isRestoring } from '../../features/backup/restore-lock'
import { useTasks } from '../tasks/store'

export type Phase = 'focus' | 'break' | 'longBreak'
export type FocusSession = { id: string; taskId: string | null; taskTitle: string | null; completedAt: string; durationMinutes: number }
type TimerState = {
  phase: Phase
  focusMinutes: number
  breakMinutes: number
  longBreakMinutes: number
  longBreakInterval: number
  remainingMs: number
  deadline: number | null
  completed: number
  selectedTaskId: string | null
  sessionStarted: boolean
  sessionTaskId: string | null
  sessionTaskTitle: string | null
  history: FocusSession[]
  soundEnabled: boolean
  notificationsEnabled: boolean
  start: (now?: number) => void
  pause: (now?: number) => void
  reset: () => void
  switchPhase: (phase: Phase) => void
  selectTask: (id: string | null) => void
  setDurations: (focus: number, rest: number, longBreak?: number, interval?: number) => void
  setSoundEnabled: (enabled: boolean) => void
  setNotificationsEnabled: (enabled: boolean) => void
  tick: (now?: number) => void
}
const duration = (phase: Phase, focus: number, rest: number, longBreak: number) => (phase === 'focus' ? focus : phase === 'break' ? rest : longBreak) * 60_000
const clamp = (value: number, fallback: number, max = 120) => Number.isFinite(value) ? Math.min(max, Math.max(1, Math.round(value))) : fallback
const clearSession = { sessionStarted: false, sessionTaskId: null, sessionTaskTitle: null }

export const usePomodoro = create<TimerState>()(persist((set, get) => ({
  phase: 'focus', focusMinutes: 25, breakMinutes: 5, longBreakMinutes: 15, longBreakInterval: 4,
  remainingMs: 25 * 60_000, deadline: null, completed: 0, selectedTaskId: null,
  ...clearSession, history: [], soundEnabled: true, notificationsEnabled: false,
  start: (now = Date.now()) => {
    if (isRestoring()) return
    const state = get()
    if (state.deadline !== null) return
    if (state.phase === 'focus' && !state.sessionStarted) {
      const task = useTasks.getState().tasks.find(item => item.id === state.selectedTaskId && !item.done)
      set({ deadline: now + state.remainingMs, sessionStarted: true, sessionTaskId: task?.id ?? null, sessionTaskTitle: task?.text ?? null })
    } else set({ deadline: now + state.remainingMs })
  },
  pause: (now = Date.now()) => {
    if (isRestoring()) return
    const state = get()
    if (state.deadline !== null) {
      if (now >= state.deadline) state.tick(now)
      else set({ remainingMs: state.deadline - now, deadline: null })
    }
  },
  reset: () => { if (isRestoring()) return; const state = get(); set({ deadline: null, remainingMs: duration(state.phase, state.focusMinutes, state.breakMinutes, state.longBreakMinutes), ...clearSession }) },
  switchPhase: phase => { if (isRestoring()) return; const state = get(); set({ phase, deadline: null, remainingMs: duration(phase, state.focusMinutes, state.breakMinutes, state.longBreakMinutes), ...clearSession }) },
  selectTask: id => { const state = get(); if (!isRestoring() && !state.sessionStarted && state.deadline === null) set({ selectedTaskId: id }) },
  setDurations: (focus, rest, longBreak, interval) => {
    if (isRestoring()) return
    const state = get(), focusMinutes = clamp(focus, state.focusMinutes), breakMinutes = clamp(rest, state.breakMinutes)
    const longBreakMinutes = clamp(longBreak ?? state.longBreakMinutes, state.longBreakMinutes), longBreakInterval = clamp(interval ?? state.longBreakInterval, state.longBreakInterval, 20)
    set({ focusMinutes, breakMinutes, longBreakMinutes, longBreakInterval, deadline: null, remainingMs: duration(state.phase, focusMinutes, breakMinutes, longBreakMinutes), ...clearSession })
  },
  setSoundEnabled: enabled => { if (!isRestoring()) set({ soundEnabled: enabled }) },
  setNotificationsEnabled: enabled => { if (!isRestoring()) set({ notificationsEnabled: enabled }) },
  tick: (now = Date.now()) => {
    if (isRestoring()) return
    const state = get()
    if (state.deadline === null || now < state.deadline) return
    const wasFocus = state.phase === 'focus'
    const completed = state.completed + (wasFocus ? 1 : 0)
    const phase: Phase = wasFocus ? (completed % state.longBreakInterval === 0 ? 'longBreak' : 'break') : 'focus'
    const history = wasFocus ? [...state.history, { id: crypto.randomUUID(), taskId: state.sessionTaskId, taskTitle: state.sessionTaskTitle, completedAt: new Date(state.deadline).toISOString(), durationMinutes: state.focusMinutes }] : state.history
    set({ phase, completed, history, deadline: null, remainingMs: duration(phase, state.focusMinutes, state.breakMinutes, state.longBreakMinutes), ...clearSession })
  },
}), { name: 'fluentpath.pomodoro.v1', partialize: ({ phase, focusMinutes, breakMinutes, longBreakMinutes, longBreakInterval, remainingMs, deadline, completed, selectedTaskId, sessionStarted, sessionTaskId, sessionTaskTitle, history, soundEnabled, notificationsEnabled }) => ({ phase, focusMinutes, breakMinutes, longBreakMinutes, longBreakInterval, remainingMs, deadline, completed, selectedTaskId, sessionStarted, sessionTaskId, sessionTaskTitle, history, soundEnabled, notificationsEnabled }) }))

export function formatTime(ms: number) {
  const seconds = Math.ceil(Math.max(0, ms) / 1000)
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
