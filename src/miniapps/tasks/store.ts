import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type PracticeTask = { id: string; text: string; done: boolean; createdAt: string; estimatedSessions?: number }
type TaskState = {
  tasks: PracticeTask[]
  add: (text: string, estimatedSessions?: number) => void
  toggle: (id: string) => void
  rename: (id: string, text: string, estimatedSessions?: number) => void
  remove: (id: string) => void
}
const estimate = (value: number) => Number.isFinite(value) ? Math.max(1, Math.min(99, Math.round(value))) : 1
export const useTasks = create<TaskState>()(persist(set => ({
  tasks: [],
  add: (text, estimatedSessions = 1) => { const value = text.trim(); if (value) set(state => ({ tasks: [{ id: crypto.randomUUID(), text: value, done: false, createdAt: new Date().toISOString(), estimatedSessions: estimate(estimatedSessions) }, ...state.tasks] })) },
  toggle: id => set(state => ({ tasks: state.tasks.map(task => task.id === id ? { ...task, done: !task.done } : task) })),
  rename: (id, text, estimatedSessions) => { const value = text.trim(); if (value) set(state => ({ tasks: state.tasks.map(task => task.id === id ? { ...task, text: value, ...(estimatedSessions === undefined ? {} : { estimatedSessions: estimate(estimatedSessions) }) } : task) })) },
  remove: id => set(state => ({ tasks: state.tasks.filter(task => task.id !== id) })),
}), { name: 'fluentpath.tasks.v1', partialize: ({ tasks }) => ({ tasks }) }))
